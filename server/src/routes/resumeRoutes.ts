import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertValidPdfBuffer, pdfUpload } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import { Application } from '../models/Application.js';
import { Resume } from '../models/Resume.js';
import { getResumeStorage } from '../services/resumeStorageService.js';

export const resumeRouter = Router();
resumeRouter.use(requireAuth);

const uploadMetadataSchema = z.object({
  title: z.string().trim().min(1, 'Resume title is required').max(120),
  versionLabel: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(1000).optional().default(''),
});

const updateMetadataSchema = z.object({
  versionLabel: z.string().trim().min(1).max(60).optional(),
  notes: z.string().trim().max(1000).optional(),
  isArchived: z.boolean().optional(),
});

function sanitizeFileSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'resume'
  );
}

resumeRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [resumes, linkedApps] = await Promise.all([
      Resume.find({ userId: req.user!.objectId })
        .sort({ title: 1, versionNumber: -1, createdAt: -1 })
        .lean(),
      Application.find({
        userId: req.user!.objectId,
        resumeId: { $ne: null },
      })
        .select('companyName jobRole status resumeId applicationDate')
        .sort({ applicationDate: -1 })
        .lean(),
    ]);

    const appsByResume = new Map<
      string,
      Array<{
        id: string;
        companyName: string;
        jobRole: string;
        status: string;
      }>
    >();

    for (const app of linkedApps) {
      if (!app.resumeId) continue;
      const key = app.resumeId.toString();
      const list = appsByResume.get(key) || [];
      list.push({
        id: app._id.toString(),
        companyName: app.companyName,
        jobRole: app.jobRole,
        status: app.status,
      });
      appsByResume.set(key, list);
    }

    const enriched = resumes.map((resume) => {
      const associated = appsByResume.get(resume._id.toString()) || [];
      return {
        ...resume,
        linkedApplicationsCount: associated.length,
        linkedApplications: associated,
      };
    });

    res.json({ resumes: enriched });
  } catch (err) {
    next(err);
  }
});

resumeRouter.post(
  '/',
  pdfUpload.single('file'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'FILE_REQUIRED', 'Please upload a PDF resume file.');
      }

      assertValidPdfBuffer(req.file.buffer);

      const parsed = uploadMetadataSchema.parse(req.body);

      // Compute the next immutable version number for this user + resume title
      const latestVersion = await Resume.findOne({
        userId: req.user!.objectId,
        title: parsed.title,
      })
        .sort({ versionNumber: -1 })
        .select('versionNumber')
        .lean();

      const nextVersionNumber = (latestVersion?.versionNumber || 0) + 1;
      const versionLabel =
        parsed.versionLabel && parsed.versionLabel.trim().length > 0
          ? parsed.versionLabel.trim()
          : `v${nextVersionNumber}`;

      const stored = await getResumeStorage().uploadPdf({
        buffer: req.file.buffer,
        userId: req.user!.id,
        safeBaseName: sanitizeFileSlug(parsed.title),
        versionNumber: nextVersionNumber,
      });

      const resume = await Resume.create({
        userId: req.user!.objectId,
        title: parsed.title,
        versionLabel,
        versionNumber: nextVersionNumber,
        originalFileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: 'application/pdf',
        cloudinaryPublicId: stored.publicId,
        cloudinaryResourceType: stored.resourceType,
        fileUrl: stored.fileUrl,
        checksumSha256: stored.checksumSha256,
        notes: parsed.notes,
        isArchived: false,
      });

      res.status(201).json({
        resume: {
          ...resume.toObject(),
          linkedApplicationsCount: 0,
          linkedApplications: [],
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

resumeRouter.get('/:id/file', async (req: AuthenticatedRequest, res, next) => {
  try {
    const resume = await Resume.findOne({
      _id: req.params.id,
      userId: req.user!.objectId,
    }).lean();

    if (!resume) {
      throw new AppError(404, 'RESUME_NOT_FOUND', 'Resume version not found.');
    }

    const { buffer, contentType } = await getResumeStorage().fetchPdfStream(
      resume.fileUrl,
      resume.cloudinaryPublicId
    );

    const download = req.query.download === '1' || req.query.download === 'true';
    const safeFilename = resume.originalFileName.replace(/["\r\n]/g, '_');

    res.setHeader('Content-Type', contentType || 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${safeFilename}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch(
  '/:id',
  validateBody(updateMetadataSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const updates = req.body as z.infer<typeof updateMetadataSchema>;

      // Note: File URL, binary, title, and versionNumber are intentionally immutable
      // so historical resume versions can never be overwritten.
      const updated = await Resume.findOneAndUpdate(
        { _id: req.params.id, userId: req.user!.objectId },
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();

      if (!updated) {
        throw new AppError(404, 'RESUME_NOT_FOUND', 'Resume version not found.');
      }

      res.json({ resume: updated });
    } catch (err) {
      next(err);
    }
  }
);

resumeRouter.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid resume ID.');
    }

    const resume = await Resume.findOne({
      _id: req.params.id,
      userId: req.user!.objectId,
    });

    if (!resume) {
      throw new AppError(404, 'RESUME_NOT_FOUND', 'Resume version not found.');
    }

    const linkedCount = await Application.countDocuments({
      userId: req.user!.objectId,
      resumeId: resume._id,
    });

    const forceUnlink = req.query.unlink === 'true';
    if (linkedCount > 0 && !forceUnlink) {
      throw new AppError(
        409,
        'RESUME_IN_USE',
        `This resume version is associated with ${linkedCount} application(s). Unlink or archive it instead of deleting historical records.`,
        { linkedCount }
      );
    }

    await getResumeStorage().deletePdf(
      resume.cloudinaryPublicId,
      resume.cloudinaryResourceType
    );

    if (linkedCount > 0 && forceUnlink) {
      await Application.updateMany(
        { userId: req.user!.objectId, resumeId: resume._id },
        { $set: { resumeId: null } }
      );
    }

    await resume.deleteOne();

    res.json({ deletedId: resume._id.toString() });
  } catch (err) {
    next(err);
  }
});
