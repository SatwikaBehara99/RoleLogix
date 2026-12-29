import mongoose, { Document, Schema } from 'mongoose';

export const REMINDER_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type ReminderPriority = (typeof REMINDER_PRIORITIES)[number];

export interface IReminder extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId | null;
  title: string;
  description: string;
  dueDate: Date;
  priority: ReminderPriority;
  isCompleted: boolean;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const reminderSchema = new Schema<IReminder>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    priority: {
      type: String,
      enum: REMINDER_PRIORITIES,
      default: 'Medium',
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'reminders',
  }
);

reminderSchema.index({ userId: 1, isCompleted: 1, dueDate: 1 });
reminderSchema.index({ userId: 1, applicationId: 1 });

export const Reminder = mongoose.model<IReminder>('Reminder', reminderSchema);
