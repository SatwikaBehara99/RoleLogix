import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import {
  requireAuth,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  targetRole: z.string().trim().max(120).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  targetRole: z.string().trim().max(120).optional(),
});

authRouter.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password, targetRole } = req.body as z.infer<
      typeof registerSchema
    >;

    const normalizedEmail = email.toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new AppError(
        409,
        'EMAIL_IN_USE',
        'An account with this email already exists.'
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      targetRole,
    });

    const token = signAuthToken(user._id.toString(), user.email);

    res.status(201).json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        targetRole: user.targetRole,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const normalizedEmail = email.toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+passwordHash'
    );
    if (!user) {
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email or password.'
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email or password.'
      );
    }

    const token = signAuthToken(user._id.toString(), user.email);

    res.json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        targetRole: user.targetRole,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json({
    user: {
      id: req.user!.id,
      name: req.user!.name,
      email: req.user!.email,
      targetRole: req.user!.targetRole,
    },
  });
});

authRouter.patch(
  '/me',
  requireAuth,
  validateBody(updateProfileSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const updates = req.body as z.infer<typeof updateProfileSchema>;
      const updated = await User.findByIdAndUpdate(
        req.user!.objectId,
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();

      if (!updated) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      res.json({
        user: {
          id: updated._id.toString(),
          name: updated.name,
          email: updated.email,
          targetRole: updated.targetRole,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
