import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import {
  Application,
  APPLICATION_PORTALS,
  APPLICATION_STATUSES,
  JOB_TYPES,
} from '../models/Application.js';
import { JobDescription } from '../models/JobDescription.js';
import { Reminder } from '../models/Reminder.js';
import { Resume } from '../models/Resume.js';

export const applicationRouter = Router();
applicationRouter.use(requireAuth);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Job posting URL must be a valid http(s) URL.' }
  )
  .optional()
  .default('');

const objectIdOrNull = z
  .string()
  .trim()
  .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), {
    message: 'Invalid reference ID format.',
  })
  .nullable()
  .optional();

const createApplicationSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(160),
  jobRole: z.string().trim().min(1, 'Job role is required').max(160),
  jobDescription: z.string().max(40000).optional().default(''),
  jobDescriptionId: objectIdOrNull,
  resumeId: objectIdOrNull,
  jobLocation: z.string().trim().max(160).optional().default(''),
  jobType: z.enum(JOB_TYPES).optional().default('Full-time'),
  salary: z.string().trim().max(100).optional().default(''),
  applicationDate: z
    .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.date()])
    .optional(),
  applicationPortal: z.enum(APPLICATION_PORTALS).optional().default('LinkedIn'),
  jobPostingUrl: optionalUrlSchema,
  status: z.enum(APPLICATION_STATUSES).optional().default('Applied'),
  notes: z.string().max(5000).optional().default(''),
});

const updateApplicationSchema = createApplicationSchema.partial();

const listQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  portal: z.enum(APPLICATION_PORTALS).optional(),
  jobType: z.enum(JOB_TYPES).optional(),
  sortBy: z
    .enum(['applicationDate', 'companyName', 'updatedAt', 'createdAt'])
    .optional()
    .default('applicationDate'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

async function verifyOwnedReferences(
  userId: mongoose.Types.ObjectId,
  resumeId?: string | null,
  jobDescriptionId?: string | null
): Promise<{
  resolvedResumeId: mongoose.Types.ObjectId | null | undefined;
  resolvedJdId: mongoose.Types.ObjectId | null | undefined;
}> {
  let resolvedResumeId: mongoose.Types.ObjectId | null | undefined;
  let resolvedJdId: mongoose.Types.ObjectId | null | undefined;

  if (resumeId !== undefined) {
    if (resumeId === null || resumeId === '') {
      resolvedResumeId = null;
    } else {
      const resume = await Resume.findOne({ _id: resumeId, userId }).lean();
      if (!resume) {
        throw new AppError(
          404,
          'RESUME_NOT_FOUND',
          'Selected resume version was not found in your account.'
        );
      }
      resolvedResumeId = resume._id;
    }
  }

  if (jobDescriptionId !== undefined) {
    if (jobDescriptionId === null || jobDescriptionId === '') {
      resolvedJdId = null;
    } else {
      const jd = await JobDescription.findOne({
        _id: jobDescriptionId,
        userId,
      }).lean();
      if (!jd) {
        throw new AppError(
          404,
          'JD_NOT_FOUND',
          'Selected job description was not found in your account.'
        );
      }
      resolvedJdId = jd._id;
    }
  }

  return { resolvedResumeId, resolvedJdId };
}

applicationRouter.get(
  '/',
  validateQuery(listQuerySchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { search, status, portal, jobType, sortBy, sortOrder, page, limit } =
        req.query as unknown as z.infer<typeof listQuerySchema>;

      const filter: Record<string, unknown> = { userId: req.user!.objectId };

      if (status) filter.status = status;
      if (portal) filter.applicationPortal = portal;
      if (jobType) filter.jobType = jobType;
      if (search) {
        const regex = new RegExp(escapeRegExp(search), 'i');
        filter.$or = [
          { companyName: regex },
          { jobRole: regex },
          { jobLocation: regex },
          { notes: regex },
        ];
      }

      const direction = sortOrder === 'asc' ? 1 : -1;
      const sortObj: Record<string, 1 | -1> = { [sortBy]: direction };
      if (sortBy !== 'createdAt') {
        sortObj.createdAt = -1;
      }

      const skip = (page - 1) * limit;

      const [applications, total] = await Promise.all([
        Application.find(filter)
          .sort(sortObj)
          .skip(skip)
          .limit(limit)
          .populate('resumeId', 'title versionLabel versionNumber originalFileName fileUrl')
          .populate('jobDescriptionId', 'title companyName extractedSkills')
          .lean(),
        Application.countDocuments(filter),
      ]);

      res.json({
        applications,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

applicationRouter.post(
  '/',
  validateBody(createApplicationSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = req.body as z.infer<typeof createApplicationSchema>;
      const { resolvedResumeId, resolvedJdId } = await verifyOwnedReferences(
        req.user!.objectId,
        data.resumeId,
        data.jobDescriptionId
      );

      let jobDescriptionText = data.jobDescription || '';
      if (!jobDescriptionText && resolvedJdId) {
        const linkedJd = await JobDescription.findById(resolvedJdId).select('rawText').lean();
        if (linkedJd) {
          jobDescriptionText = linkedJd.rawText;
        }
      }

      const parsedDate = data.applicationDate
        ? new Date(data.applicationDate)
        : new Date();

      const application = await Application.create({
        userId: req.user!.objectId,
        companyName: data.companyName,
        jobRole: data.jobRole,
        jobDescription: jobDescriptionText,
        jobDescriptionId: resolvedJdId ?? null,
        resumeId: resolvedResumeId ?? null,
        jobLocation: data.jobLocation,
        jobType: data.jobType,
        salary: data.salary,
        applicationDate: parsedDate,
        applicationPortal: data.applicationPortal,
        jobPostingUrl: data.jobPostingUrl,
        status: data.status,
        notes: data.notes,
        statusHistory: [
          {
            status: data.status,
            changedAt: new Date(),
            note: 'Application created',
          },
        ],
      });

      const populated = await Application.findById(application._id)
        .populate('resumeId', 'title versionLabel versionNumber originalFileName fileUrl')
        .populate('jobDescriptionId', 'title companyName extractedSkills')
        .lean();

      res.status(201).json({ application: populated });
    } catch (err) {
      next(err);
    }
  }
);

applicationRouter.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const application = await Application.findOne({
      _id: req.params.id,
      userId: req.user!.objectId,
    })
      .populate('resumeId', 'title versionLabel versionNumber originalFileName fileUrl')
      .populate('jobDescriptionId', 'title companyName extractedSkills rawText')
      .lean();

    if (!application) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    }

    res.json({ application });
  } catch (err) {
    next(err);
  }
});

applicationRouter.patch(
  '/:id',
  validateBody(updateApplicationSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const existing = await Application.findOne({
        _id: req.params.id,
        userId: req.user!.objectId,
      });

      if (!existing) {
        throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      }

      const data = req.body as z.infer<typeof updateApplicationSchema>;
      const { resolvedResumeId, resolvedJdId } = await verifyOwnedReferences(
        req.user!.objectId,
        data.resumeId,
        data.jobDescriptionId
      );

      if (data.companyName !== undefined) existing.companyName = data.companyName;
      if (data.jobRole !== undefined) existing.jobRole = data.jobRole;
      if (data.jobDescription !== undefined) existing.jobDescription = data.jobDescription;
      if (resolvedJdId !== undefined) existing.jobDescriptionId = resolvedJdId;
      if (resolvedResumeId !== undefined) existing.resumeId = resolvedResumeId;
      if (data.jobLocation !== undefined) existing.jobLocation = data.jobLocation;
      if (data.jobType !== undefined) existing.jobType = data.jobType;
      if (data.salary !== undefined) existing.salary = data.salary;
      if (data.applicationDate !== undefined) {
        existing.applicationDate = new Date(data.applicationDate);
      }
      if (data.applicationPortal !== undefined) {
        existing.applicationPortal = data.applicationPortal;
      }
      if (data.jobPostingUrl !== undefined) existing.jobPostingUrl = data.jobPostingUrl;
      if (data.notes !== undefined) existing.notes = data.notes;

      if (data.status !== undefined && data.status !== existing.status) {
        existing.status = data.status;
        existing.statusHistory.push({
          status: data.status,
          changedAt: new Date(),
        });
      }

      await existing.save();

      const populated = await Application.findById(existing._id)
        .populate('resumeId', 'title versionLabel versionNumber originalFileName fileUrl')
        .populate('jobDescriptionId', 'title companyName extractedSkills')
        .lean();

      res.json({ application: populated });
    } catch (err) {
      next(err);
    }
  }
);

applicationRouter.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deleted = await Application.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.objectId,
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    }

    await Reminder.updateMany(
      { userId: req.user!.objectId, applicationId: deleted._id },
      { $set: { applicationId: null } }
    );

    res.json({ deletedId: deleted._id.toString() });
  } catch (err) {
    next(err);
  }
});
