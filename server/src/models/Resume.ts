import mongoose, { Document, Schema } from 'mongoose';

export interface IResume extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  versionLabel: string;
  versionNumber: number;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  cloudinaryPublicId: string;
  cloudinaryResourceType: string;
  fileUrl: string;
  checksumSha256: string;
  notes: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const resumeSchema = new Schema<IResume>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    versionLabel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 1,
    },
    mimeType: {
      type: String,
      required: true,
      enum: ['application/pdf'],
    },
    cloudinaryPublicId: {
      type: String,
      required: true,
    },
    cloudinaryResourceType: {
      type: String,
      required: true,
      default: 'raw',
    },
    fileUrl: {
      type: String,
      required: true,
    },
    checksumSha256: {
      type: String,
      required: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'resumes',
  }
);

resumeSchema.index({ userId: 1, createdAt: -1 });
resumeSchema.index(
  { userId: 1, title: 1, versionNumber: -1 },
  { unique: true }
);

export const Resume = mongoose.model<IResume>('Resume', resumeSchema);
