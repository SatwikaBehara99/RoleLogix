import mongoose, { Document, Schema } from 'mongoose';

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

export interface IStatusHistoryEntry {
  status: ApplicationStatus;
  changedAt: Date;
  note?: string;
}

export interface IApplication extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  companyName: string;
  jobRole: string;
  jobDescription: string;
  jobDescriptionId: mongoose.Types.ObjectId | null;
  resumeId: mongoose.Types.ObjectId | null;
  jobLocation: string;
  jobType: JobType;
  salary: string;
  applicationDate: Date;
  applicationPortal: ApplicationPortal;
  jobPostingUrl: string;
  status: ApplicationStatus;
  notes: string;
  statusHistory: IStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const statusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    changedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    note: {
      type: String,
      default: '',
      maxlength: 300,
    },
  },
  { _id: false }
);

const applicationSchema = new Schema<IApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    jobRole: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    jobDescription: {
      type: String,
      default: '',
      maxlength: 40000,
    },
    jobDescriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'JobDescription',
      default: null,
    },
    resumeId: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    jobLocation: {
      type: String,
      default: '',
      trim: true,
      maxlength: 160,
    },
    jobType: {
      type: String,
      enum: JOB_TYPES,
      default: 'Full-time',
    },
    salary: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    applicationDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    applicationPortal: {
      type: String,
      enum: APPLICATION_PORTALS,
      default: 'LinkedIn',
    },
    jobPostingUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'Applied',
    },
    notes: {
      type: String,
      default: '',
      maxlength: 5000,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'applications',
  }
);

applicationSchema.index({ userId: 1, applicationDate: -1 });
applicationSchema.index({ userId: 1, status: 1 });
applicationSchema.index({ userId: 1, companyName: 1 });
applicationSchema.index({ userId: 1, resumeId: 1 });
applicationSchema.index({ userId: 1, jobDescriptionId: 1 });

export const Application = mongoose.model<IApplication>(
  'Application',
  applicationSchema
);
