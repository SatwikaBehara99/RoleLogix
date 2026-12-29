import mongoose from 'mongoose';
import { z } from 'zod';
import {
  Application,
  APPLICATION_PORTALS,
  APPLICATION_STATUSES,
  JOB_TYPES,
} from '../models/Application.js';
import { Reminder } from '../models/Reminder.js';
import { Resume } from '../models/Resume.js';
import { getApplicationSummary, getWeeklyActivity } from './analyticsService.js';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const listApplicationsSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  companyName: z.string().trim().min(1).max(120).optional(),
  applicationPortal: z.enum(APPLICATION_PORTALS).optional(),
  jobType: z.enum(JOB_TYPES).optional(),
  daysBack: z.number().int().min(1).max(3650).optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

const companyLookupSchema = z.object({
  companyName: z.string().trim().min(1).max(120),
});

const weeklyActivitySchema = z.object({
  weeks: z.number().int().min(1).max(26).default(8),
});

const noResponseSchema = z.object({
  staleAppliedDays: z.number().int().min(1).max(365).optional(),
});

const remindersSchema = z.object({
  includeCompleted: z.boolean().default(false),
  limit: z.number().int().min(1).max(30).default(15),
});

export interface ToolExecutionResult {
  data: unknown;
  recordCount: number;
}

export async function executeValidatedAiTool(
  toolName: string,
  rawArgs: unknown,
  userId: mongoose.Types.ObjectId
): Promise<ToolExecutionResult> {
  const args = (rawArgs && typeof rawArgs === 'object' ? rawArgs : {}) as Record<
    string,
    unknown
  >;

  switch (toolName) {
    case 'get_application_summary': {
      const result = await getApplicationSummary(userId);
      return {
        data: result,
        recordCount: result.summary.total,
      };
    }

    case 'list_applications': {
      const parsed = listApplicationsSchema.parse(args);
      const query: Record<string, unknown> = { userId };

      if (parsed.status) query.status = parsed.status;
      if (parsed.applicationPortal) query.applicationPortal = parsed.applicationPortal;
      if (parsed.jobType) query.jobType = parsed.jobType;
      if (parsed.companyName) {
        query.companyName = {
          $regex: escapeRegExp(parsed.companyName),
          $options: 'i',
        };
      }
      if (parsed.daysBack) {
        const since = new Date();
        since.setUTCDate(since.getUTCDate() - parsed.daysBack);
        query.applicationDate = { $gte: since };
      }

      const apps = await Application.find(query)
        .sort({ applicationDate: -1, createdAt: -1 })
        .limit(parsed.limit)
        .populate('resumeId', 'title versionLabel versionNumber originalFileName')
        .populate('jobDescriptionId', 'title extractedSkills')
        .lean();

      const formatted = apps.map((app) => {
        const resume = app.resumeId as
          | {
              title?: string;
              versionLabel?: string;
              versionNumber?: number;
              originalFileName?: string;
            }
          | null;
        const jd = app.jobDescriptionId as
          | { title?: string; extractedSkills?: string[] }
          | null;

        return {
          id: app._id.toString(),
          companyName: app.companyName,
          jobRole: app.jobRole,
          status: app.status,
          applicationDate: app.applicationDate,
          applicationPortal: app.applicationPortal,
          jobLocation: app.jobLocation,
          jobType: app.jobType,
          salary: app.salary,
          resume: resume
            ? {
                title: resume.title,
                versionLabel: resume.versionLabel,
                versionNumber: resume.versionNumber,
                originalFileName: resume.originalFileName,
              }
            : null,
          linkedJobDescription: jd
            ? {
                title: jd.title,
                extractedSkills: jd.extractedSkills || [],
              }
            : null,
        };
      });

      return {
        data: { count: formatted.length, applications: formatted },
        recordCount: formatted.length,
      };
    }

    case 'get_company_applications': {
      const parsed = companyLookupSchema.parse(args);
      const apps = await Application.find({
        userId,
        companyName: { $regex: escapeRegExp(parsed.companyName), $options: 'i' },
      })
        .sort({ applicationDate: -1 })
        .limit(25)
        .populate('resumeId', 'title versionLabel versionNumber originalFileName createdAt')
        .populate('jobDescriptionId', 'title extractedSkills')
        .lean();

      const formatted = apps.map((app) => {
        const resume = app.resumeId as
          | {
              title?: string;
              versionLabel?: string;
              versionNumber?: number;
              originalFileName?: string;
              createdAt?: Date;
            }
          | null;
        const jd = app.jobDescriptionId as
          | { title?: string; extractedSkills?: string[] }
          | null;
        return {
          id: app._id.toString(),
          companyName: app.companyName,
          jobRole: app.jobRole,
          status: app.status,
          applicationDate: app.applicationDate,
          applicationPortal: app.applicationPortal,
          notes: app.notes,
          resumeUsed: resume
            ? `${resume.title} (${resume.versionLabel}, v${resume.versionNumber}, file: ${resume.originalFileName})`
            : 'No resume linked',
          resumeDetails: resume || null,
          jobDescription: jd || null,
        };
      });

      return {
        data: {
          queryCompany: parsed.companyName,
          matchesFound: formatted.length,
          applications: formatted,
        },
        recordCount: formatted.length,
      };
    }

    case 'get_weekly_activity': {
      const parsed = weeklyActivitySchema.parse(args);
      const weeklyActivity = await getWeeklyActivity(userId, parsed.weeks);
      const totalInRange = weeklyActivity.reduce((acc, w) => acc + w.count, 0);
      return {
        data: {
          weeksRequested: parsed.weeks,
          totalApplicationsInRange: totalInRange,
          weeklyActivity,
        },
        recordCount: weeklyActivity.length,
      };
    }

    case 'get_applications_with_no_response': {
      const parsed = noResponseSchema.parse(args);
      const noResponseApps = await Application.find({
        userId,
        status: 'No Response',
      })
        .sort({ applicationDate: -1 })
        .limit(50)
        .select('companyName jobRole status applicationDate applicationPortal')
        .lean();

      let staleAppliedApps: Array<{
        companyName: string;
        jobRole: string;
        status: string;
        applicationDate: Date;
        applicationPortal: string;
      }> = [];

      if (parsed.staleAppliedDays) {
        const cutoff = new Date();
        cutoff.setUTCDate(cutoff.getUTCDate() - parsed.staleAppliedDays);
        staleAppliedApps = await Application.find({
          userId,
          status: { $in: ['Applied', 'Viewed'] },
          applicationDate: { $lte: cutoff },
        })
          .sort({ applicationDate: 1 })
          .limit(50)
          .select('companyName jobRole status applicationDate applicationPortal')
          .lean();
      }

      return {
        data: {
          explicitNoResponseCount: noResponseApps.length,
          explicitNoResponseApplications: noResponseApps,
          ...(parsed.staleAppliedDays
            ? {
                staleAppliedDaysThreshold: parsed.staleAppliedDays,
                staleAppliedCount: staleAppliedApps.length,
                staleAppliedApplications: staleAppliedApps,
              }
            : {}),
        },
        recordCount: noResponseApps.length + staleAppliedApps.length,
      };
    }

    case 'get_resumes_summary': {
      const [resumes, appResumeCounts] = await Promise.all([
        Resume.find({ userId })
          .sort({ createdAt: -1 })
          .limit(50)
          .select('title versionLabel versionNumber originalFileName fileSize createdAt isArchived')
          .lean(),
        Application.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
          { $match: { userId, resumeId: { $ne: null } } },
          { $group: { _id: '$resumeId', count: { $sum: 1 } } },
        ]),
      ]);

      const countMap = new Map(
        appResumeCounts.map((row) => [row._id.toString(), row.count])
      );

      const formatted = resumes.map((r) => ({
        id: r._id.toString(),
        title: r.title,
        versionLabel: r.versionLabel,
        versionNumber: r.versionNumber,
        originalFileName: r.originalFileName,
        fileSizeBytes: r.fileSize,
        uploadedAt: r.createdAt,
        isArchived: r.isArchived,
        linkedApplicationsCount: countMap.get(r._id.toString()) || 0,
      }));

      return {
        data: {
          totalResumes: formatted.length,
          resumes: formatted,
        },
        recordCount: formatted.length,
      };
    }

    case 'get_upcoming_reminders': {
      const parsed = remindersSchema.parse(args);
      const query: Record<string, unknown> = { userId };
      if (!parsed.includeCompleted) {
        query.isCompleted = false;
      }

      const reminders = await Reminder.find(query)
        .sort({ dueDate: 1 })
        .limit(parsed.limit)
        .populate('applicationId', 'companyName jobRole status')
        .lean();

      return {
        data: {
          count: reminders.length,
          reminders,
        },
        recordCount: reminders.length,
      };
    }

    default:
      throw new Error(`Unknown or unauthorized AI tool requested: ${toolName}`);
  }
}

export const AI_TOOL_DEFINITIONS = [
  {
    name: 'get_application_summary',
    description:
      'Get exact counts of all job applications for the user: total, applied, inProgress, interviews, offers, rejected, wishlist, withdrawn, noResponse, per-status breakdown, and portal breakdown.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'list_applications',
    description:
      'List job applications filtered by status, companyName, applicationPortal, jobType, or daysBack. Returns application details along with linked resume version and job description skills.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: {
          type: 'STRING',
          description: `Optional exact status filter: ${APPLICATION_STATUSES.join(', ')}`,
        },
        companyName: {
          type: 'STRING',
          description: 'Optional case-insensitive substring of company name.',
        },
        applicationPortal: {
          type: 'STRING',
          description: `Optional portal filter: ${APPLICATION_PORTALS.join(', ')}`,
        },
        jobType: {
          type: 'STRING',
          description: `Optional job type filter: ${JOB_TYPES.join(', ')}`,
        },
        daysBack: {
          type: 'INTEGER',
          description: 'Optional number of past days to filter by applicationDate.',
        },
        limit: {
          type: 'INTEGER',
          description: 'Maximum results to return (1 to 50, default 20).',
        },
      },
    },
  },
  {
    name: 'get_company_applications',
    description:
      'Look up all applications for a specific company, including which exact resume version and job description were associated with each application.',
    parameters: {
      type: 'OBJECT',
      properties: {
        companyName: {
          type: 'STRING',
          description: 'The company name to look up (e.g. Google, Stripe).',
        },
      },
      required: ['companyName'],
    },
  },
  {
    name: 'get_weekly_activity',
    description:
      'Get weekly application submission counts grouped by week (Monday start) for the last N weeks.',
    parameters: {
      type: 'OBJECT',
      properties: {
        weeks: {
          type: 'INTEGER',
          description: 'Number of weeks to inspect (1 to 26, default 8).',
        },
      },
    },
  },
  {
    name: 'get_applications_with_no_response',
    description:
      'Get applications with status "No Response", and optionally Applied/Viewed applications older than staleAppliedDays.',
    parameters: {
      type: 'OBJECT',
      properties: {
        staleAppliedDays: {
          type: 'INTEGER',
          description:
            'Optional threshold in days to also include Applied or Viewed applications older than this many days.',
        },
      },
    },
  },
  {
    name: 'get_resumes_summary',
    description:
      'List all stored PDF resume versions for the user and how many applications use each version.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'get_upcoming_reminders',
    description:
      'List the user reminders (follow-ups, interview prep, deadlines) from the reminders collection.',
    parameters: {
      type: 'OBJECT',
      properties: {
        includeCompleted: {
          type: 'BOOLEAN',
          description: 'Whether to include completed reminders (default false).',
        },
        limit: {
          type: 'INTEGER',
          description: 'Maximum number of reminders to return (1 to 30, default 15).',
        },
      },
    },
  },
] as const;
