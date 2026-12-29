import mongoose from 'mongoose';
import {
  Application,
  APPLICATION_PORTALS,
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../models/Application.js';
import { Reminder } from '../models/Reminder.js';

const IN_PROGRESS_STATUSES: ReadonlySet<ApplicationStatus> = new Set([
  'Viewed',
  'Recruiter Contacted',
  'Shortlisted',
  'Assessment',
]);

const INTERVIEW_STATUSES: ReadonlySet<ApplicationStatus> = new Set([
  'Interview Scheduled',
  'Interview Completed',
]);

export interface DashboardSummary {
  total: number;
  applied: number;
  inProgress: number;
  interviews: number;
  offers: number;
  rejected: number;
  wishlist: number;
  withdrawn: number;
  noResponse: number;
}

export interface StatusCount {
  status: ApplicationStatus;
  count: number;
}

export interface PortalCount {
  portal: string;
  count: number;
}

export interface WeeklyActivityPoint {
  weekStart: string;
  label: string;
  count: number;
}

function getMondayUtc(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function formatWeekLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export async function getApplicationSummary(
  userId: mongoose.Types.ObjectId
): Promise<{
  summary: DashboardSummary;
  statusBreakdown: StatusCount[];
  portalBreakdown: PortalCount[];
}> {
  const [statusAgg, portalAgg] = await Promise.all([
    Application.aggregate<{ _id: ApplicationStatus; count: number }>([
      { $match: { userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.aggregate<{ _id: string; count: number }>([
      { $match: { userId } },
      { $group: { _id: '$applicationPortal', count: { $sum: 1 } } },
    ]),
  ]);

  const statusMap = new Map<ApplicationStatus, number>();
  for (const status of APPLICATION_STATUSES) {
    statusMap.set(status, 0);
  }
  for (const row of statusAgg) {
    if (row._id) {
      statusMap.set(row._id, row.count);
    }
  }

  let total = 0;
  let inProgress = 0;
  let interviews = 0;

  for (const [status, count] of statusMap.entries()) {
    total += count;
    if (IN_PROGRESS_STATUSES.has(status)) {
      inProgress += count;
    }
    if (INTERVIEW_STATUSES.has(status)) {
      interviews += count;
    }
  }

  const summary: DashboardSummary = {
    total,
    applied: statusMap.get('Applied') || 0,
    inProgress,
    interviews,
    offers: statusMap.get('Offer Received') || 0,
    rejected: statusMap.get('Rejected') || 0,
    wishlist: statusMap.get('Wishlist') || 0,
    withdrawn: statusMap.get('Withdrawn') || 0,
    noResponse: statusMap.get('No Response') || 0,
  };

  const statusBreakdown: StatusCount[] = APPLICATION_STATUSES.map((status) => ({
    status,
    count: statusMap.get(status) || 0,
  }));

  const portalMap = new Map<string, number>();
  for (const portal of APPLICATION_PORTALS) {
    portalMap.set(portal, 0);
  }
  for (const row of portalAgg) {
    if (row._id) {
      portalMap.set(row._id, row.count);
    }
  }
  const portalBreakdown: PortalCount[] = Array.from(portalMap.entries()).map(
    ([portal, count]) => ({ portal, count })
  );

  return { summary, statusBreakdown, portalBreakdown };
}

export async function getWeeklyActivity(
  userId: mongoose.Types.ObjectId,
  weeks = 8
): Promise<WeeklyActivityPoint[]> {
  const clampedWeeks = Math.min(Math.max(weeks, 1), 26);
  const currentMonday = getMondayUtc(new Date());
  const startMonday = new Date(currentMonday);
  startMonday.setUTCDate(startMonday.getUTCDate() - (clampedWeeks - 1) * 7);

  const records = await Application.find({
    userId,
    applicationDate: { $gte: startMonday },
  })
    .select('applicationDate')
    .lean();

  const weekCounts = new Map<string, number>();
  for (let i = 0; i < clampedWeeks; i += 1) {
    const d = new Date(startMonday);
    d.setUTCDate(d.getUTCDate() + i * 7);
    const key = d.toISOString().slice(0, 10);
    weekCounts.set(key, 0);
  }

  for (const record of records) {
    const monday = getMondayUtc(new Date(record.applicationDate));
    const key = monday.toISOString().slice(0, 10);
    if (weekCounts.has(key)) {
      weekCounts.set(key, (weekCounts.get(key) || 0) + 1);
    }
  }

  return Array.from(weekCounts.entries()).map(([weekStart, count]) => ({
    weekStart,
    label: formatWeekLabel(weekStart),
    count,
  }));
}

export async function getDashboardData(userId: mongoose.Types.ObjectId) {
  const [{ summary, statusBreakdown, portalBreakdown }, weeklyActivity, recentApplications, upcomingReminders] =
    await Promise.all([
      getApplicationSummary(userId),
      getWeeklyActivity(userId, 8),
      Application.find({ userId })
        .sort({ applicationDate: -1, createdAt: -1 })
        .limit(6)
        .populate('resumeId', 'title versionLabel versionNumber originalFileName')
        .populate('jobDescriptionId', 'title companyName extractedSkills')
        .lean(),
      Reminder.find({ userId, isCompleted: false })
        .sort({ dueDate: 1 })
        .limit(5)
        .populate('applicationId', 'companyName jobRole status')
        .lean(),
    ]);

  return {
    summary,
    statusBreakdown,
    portalBreakdown,
    weeklyActivity,
    recentApplications,
    upcomingReminders,
  };
}
