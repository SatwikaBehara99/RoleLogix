import mongoose, { Document, Schema } from 'mongoose';

export interface IJobDescription extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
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
  createdAt: Date;
  updatedAt: Date;
}

const jobDescriptionSchema = new Schema<IJobDescription>(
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
      maxlength: 160,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: 160,
    },
    jobType: {
      type: String,
      default: '',
      trim: true,
      maxlength: 60,
    },
    sourceUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    rawText: {
      type: String,
      required: true,
      maxlength: 40000,
    },
    extractedSkills: {
      type: [String],
      default: [],
    },
    skillsExtractedByAi: {
      type: Boolean,
      default: false,
    },
    aiModelUsed: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
    collection: 'jobDescriptions',
  }
);

jobDescriptionSchema.index({ userId: 1, createdAt: -1 });
jobDescriptionSchema.index({ userId: 1, companyName: 1 });

export const JobDescription = mongoose.model<IJobDescription>(
  'JobDescription',
  jobDescriptionSchema
);
