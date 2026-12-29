import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Application } from '../models/Application.js';
import { Reminder, REMINDER_PRIORITIES } from '../models/Reminder.js';

export const reminderRouter = Router();
reminderRouter.use(requireAuth);

const createReminderSchema = z.object({
  title: z.string().trim().min(1, 'Reminder title is required').max(200),
  description: z.string().trim().max(1000).optional().default(''),
  dueDate: z.union([
    z.string().datetime({ offset: true }),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    z.date(),
  ]),
  priority: z.enum(REMINDER_PRIORITIES).optional().default('Medium'),
  applicationId: z
    .string()
    .trim()
    .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), {
      message: 'Invalid application ID.',
    })
    .nullable()
    .optional(),
});

const updateReminderSchema = createReminderSchema.partial().extend({
  isCompleted: z.boolean().optional(),
});

reminderRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const filter: Record<string, unknown> = { userId: req.user!.objectId };
    if (req.query.completed === 'true') filter.isCompleted = true;
    if (req.query.completed === 'false') filter.isCompleted = false;

    const reminders = await Reminder.find(filter)
      .sort({ isCompleted: 1, dueDate: 1 })
      .populate('applicationId', 'companyName jobRole status')
      .lean();

    res.json({ reminders });
  } catch (err) {
    next(err);
  }
});

reminderRouter.post(
  '/',
  validateBody(createReminderSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = req.body as z.infer<typeof createReminderSchema>;
      let resolvedAppId: mongoose.Types.ObjectId | null = null;

      if (data.applicationId) {
        const app = await Application.findOne({
          _id: data.applicationId,
          userId: req.user!.objectId,
        })
          .select('_id')
          .lean();
        if (!app) {
          throw new AppError(
            404,
            'APPLICATION_NOT_FOUND',
            'Referenced application was not found.'
          );
        }
        resolvedAppId = app._id;
      }

      const reminder = await Reminder.create({
        userId: req.user!.objectId,
        applicationId: resolvedAppId,
        title: data.title,
        description: data.description,
        dueDate: new Date(data.dueDate),
        priority: data.priority,
      });

      const populated = await Reminder.findById(reminder._id)
        .populate('applicationId', 'companyName jobRole status')
        .lean();

      res.status(201).json({ reminder: populated });
    } catch (err) {
      next(err);
    }
  }
);

reminderRouter.patch(
  '/:id',
  validateBody(updateReminderSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const existing = await Reminder.findOne({
        _id: req.params.id,
        userId: req.user!.objectId,
      });

      if (!existing) {
        throw new AppError(404, 'REMINDER_NOT_FOUND', 'Reminder not found.');
      }

      const data = req.body as z.infer<typeof updateReminderSchema>;

      if (data.applicationId !== undefined) {
        if (!data.applicationId) {
          existing.applicationId = null;
        } else {
          const app = await Application.findOne({
            _id: data.applicationId,
            userId: req.user!.objectId,
          })
            .select('_id')
            .lean();
          if (!app) {
            throw new AppError(
              404,
              'APPLICATION_NOT_FOUND',
              'Referenced application was not found.'
            );
          }
          existing.applicationId = app._id;
        }
      }

      if (data.title !== undefined) existing.title = data.title;
      if (data.description !== undefined) existing.description = data.description;
      if (data.dueDate !== undefined) existing.dueDate = new Date(data.dueDate);
      if (data.priority !== undefined) existing.priority = data.priority;
      if (data.isCompleted !== undefined) {
        existing.isCompleted = data.isCompleted;
        existing.completedAt = data.isCompleted ? new Date() : null;
      }

      await existing.save();

      const populated = await Reminder.findById(existing._id)
        .populate('applicationId', 'companyName jobRole status')
        .lean();

      res.json({ reminder: populated });
    } catch (err) {
      next(err);
    }
  }
);

reminderRouter.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deleted = await Reminder.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.objectId,
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'REMINDER_NOT_FOUND', 'Reminder not found.');
    }

    res.json({ deletedId: deleted._id.toString() });
  } catch (err) {
    next(err);
  }
});
