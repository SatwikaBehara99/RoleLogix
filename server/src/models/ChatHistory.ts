import mongoose, { Document, Schema } from 'mongoose';

export interface IToolCallAudit {
  name: string;
  args: Record<string, unknown>;
  recordCount: number;
}

export interface IChatMessage extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed: IToolCallAudit[];
  modelUsed: string;
  createdAt: Date;
  updatedAt: Date;
}

const toolCallAuditSchema = new Schema<IToolCallAudit>(
  {
    name: { type: String, required: true },
    args: { type: Schema.Types.Mixed, default: {} },
    recordCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const chatHistorySchema = new Schema<IChatMessage>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 20000,
    },
    toolsUsed: {
      type: [toolCallAuditSchema],
      default: [],
    },
    modelUsed: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'chatHistory',
  }
);

chatHistorySchema.index({ userId: 1, sessionId: 1, createdAt: 1 });

export const ChatHistory = mongoose.model<IChatMessage>(
  'ChatHistory',
  chatHistorySchema
);
