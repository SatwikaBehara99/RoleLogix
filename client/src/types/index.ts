export const APPLICATION_STATUSES = [
  'Wishlist',
  'Applied',
  'Viewed',
  'Recruiter Contacted',
  'Shortlisted',
  'Assessment',
  'Interview Scheduled',
  'Interview Completed',
  'Offer Received',
  'Rejected',
  'Withdrawn',
  'No Response',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_PORTALS = [
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Wellfound',
  'Company Website',
  'Other',
] as const;

export type ApplicationPortal = (typeof APPLICATION_PORTALS)[number];

export const JOB_TYPES = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Freelance',
  'Remote',
  'Hybrid',
  'Other',
] as const;

export type JobType = (typeof JOB_TYPES)[number];

export const REMINDER_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type ReminderPriority = (typeof REMINDER_PRIORITIES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  targetRole: string;
  createdAt?: string;
}

export interface Resume {
  _id: string;
  userId: string;
  title: string;
  versionLabel: string;
  versionNumber: number;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  cloudinaryPublicId: string;
  fileUrl: string;
  checksumSha256: string;
  notes: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  linkedApplicationsCount?: number;
  linkedApplications?: Array<{
    id: string;
    companyName: string;
    jobRole: string;
    status: ApplicationStatus;
  }>;
}

export interface JobDescription {
  _id: string;
  userId: string;
  title: string;
  companyName: string;
  location: string;
  jobType: string;
  sourceUrl: string;
  rawText: string;
  extractedSkills: string[];
  skillsExtractedByAi: boolean;
  aiModelUsed: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  linkedApplicationsCount?: number;
}

export interface StatusHistoryEntry {
  status: ApplicationStatus;
  changedAt: string;
  note?: string;
}

export interface Application {
  _id: string;
  userId: string;
  companyName: string;
  jobRole: string;
  jobDescription: string;
  jobDescriptionId:
    | string
    | {
        _id: string;
        title: string;
        companyName: string;
        extractedSkills: string[];
        rawText?: string;
      }
    | null;
  resumeId:
    | string
    | {
        _id: string;
        title: string;
        versionLabel: string;
        versionNumber: number;
        originalFileName: string;
        fileUrl: string;
      }
    | null;
  jobLocation: string;
  jobType: JobType;
  salary: string;
  applicationDate: string;
  applicationPortal: ApplicationPortal;
  jobPostingUrl: string;
  status: ApplicationStatus;
  notes: string;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  _id: string;
  userId: string;
  applicationId:
    | string
    | {
        _id: string;
        companyName: string;
        jobRole: string;
        status: ApplicationStatus;
      }
    | null;
  title: string;
  description: string;
  dueDate: string;
  priority: ReminderPriority;
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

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

export interface DashboardData {
  summary: DashboardSummary;
  statusBreakdown: Array<{ status: ApplicationStatus; count: number }>;
  portalBreakdown: Array<{ portal: string; count: number }>;
  weeklyActivity: Array<{ weekStart: string; label: string; count: number }>;
  recentApplications: Application[];
  upcomingReminders: Reminder[];
}

export interface ToolCallAudit {
  name: string;
  args: Record<string, unknown>;
  recordCount: number;
}

export interface ChatMessage {
  _id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed: ToolCallAudit[];
  modelUsed: string;
  createdAt: string;
}

export interface IntegrationHealth {
  status: string;
  integrations: {
    mongodb: { configured: boolean; connected: boolean };
    cloudinary: { configured: boolean };
    gemini: { configured: boolean };
  };
}
