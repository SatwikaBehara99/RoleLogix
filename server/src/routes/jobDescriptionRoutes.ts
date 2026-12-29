import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Application } from '../models/Application.js';
import { JobDescription } from '../models/JobDescription.js';
import { extractSkillsFromJobDescription } from '../services/jdExtractionService.js';

export const jobDescriptionRouter = Router();
jobDescriptionRouter.use(requireAuth);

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
    { message: 'Source URL must be a valid http(s) URL.' }
  )
  .optional()
  .default('');

const createJdSchema = z.object({
  title: z.string().trim().min(1, 'Job title is required').max(160),
  companyName: z.string().trim().min(1, 'Company name is required').max(160),
  location: z.string().trim().max(160).optional().default(''),
  jobType: z.string().trim().max(60).optional().default(''),
  sourceUrl: optionalUrlSchema,
  rawText: z.string().trim().min(10, 'Job description text must be at least 10 characters').max(40000),
  extractedSkills: z.array(z.string().trim().min(1).max(60)).max(60).optional().default([]),
  notes: z.string().trim().max(2000).optional().default(''),
});

const updateJdSchema = createJdSchema.partial();

const extractPreviewSchema = z.object({
  rawText: z.string().trim().min(10, 'Provide at least 10 characters of job description text').max(40000),
});

jobDescriptionRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filter: Record<string, unknown> = { userId: req.user!.objectId };

    if (search) {
      const regex = new RegExp(escapeRegExp(search), 'i');
      filter.$or = [
        { title: regex },
        { companyName: regex },
        { extractedSkills: regex },
      ];
    }

    const [jobDescriptions, appCounts] = await Promise.all([
      JobDescription.find(filter).sort({ createdAt: -1 }).lean(),
      Application.aggregate<{ _id: string; count: number }>([
        { $match: { userId: req.user!.objectId, jobDescriptionId: { $ne: null } } },
        { $group: { _id: { $toString: '$jobDescriptionId' }, count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(appCounts.map((row) => [row._id, row.count]));

    res.json({
      jobDescriptions: jobDescriptions.map((jd) => ({
        ...jd,
        linkedApplicationsCount: countMap.get(jd._id.toString()) || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

jobDescriptionRouter.post(
  '/',
  validateBody(createJdSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = req.body as z.infer<typeof createJdSchema>;
      const jd = await JobDescription.create({
        userId: req.user!.objectId,
        ...data,
        skillsExtractedByAi: false,
      });

      res.status(201).json({
        jobDescription: {
          ...jd.toObject(),
          linkedApplicationsCount: 0,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

jobDescriptionRouter.post(
  '/extract-preview',
  validateBody(extractPreviewSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { rawText } = req.body as z.infer<typeof extractPreviewSchema>;
      const result = await extractSkillsFromJobDescription(rawText);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

jobDescriptionRouter.post(
  '/:id/extract-skills',
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const jd = await JobDescription.findOne({
        _id: req.params.id,
        userId: req.user!.objectId,
      });

      if (!jd) {
        throw new AppError(404, 'JD_NOT_FOUND', 'Job description not found.');
      }

      const result = await extractSkillsFromJobDescription(jd.rawText);
      jd.extractedSkills = result.skills;
      jd.skillsExtractedByAi = true;
      jd.aiModelUsed = result.modelUsed;
      await jd.save();

      res.json({
        jobDescription: jd.toObject(),
        skills: result.skills,
        modelUsed: result.modelUsed,
      });
    } catch (err) {
      next(err);
    }
  }
);

jobDescriptionRouter.patch(
  '/:id',
  validateBody(updateJdSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const updates = req.body as z.infer<typeof updateJdSchema>;
      const updated = await JobDescription.findOneAndUpdate(
        { _id: req.params.id, userId: req.user!.objectId },
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();

      if (!updated) {
        throw new AppError(404, 'JD_NOT_FOUND', 'Job description not found.');
      }

      res.json({ jobDescription: updated });
    } catch (err) {
      next(err);
    }
  }
);

jobDescriptionRouter.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deleted = await JobDescription.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.objectId,
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'JD_NOT_FOUND', 'Job description not found.');
    }

    await Application.updateMany(
      { userId: req.user!.objectId, jobDescriptionId: deleted._id },
      { $set: { jobDescriptionId: null } }
    );

    res.json({ deletedId: deleted._id.toString() });
  } catch (err) {
    next(err);
  }
});
