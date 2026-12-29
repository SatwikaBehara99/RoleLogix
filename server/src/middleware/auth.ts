import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from './errorHandler.js';

export interface AuthUser {
  id: string;
  objectId: mongoose.Types.ObjectId;
  name: string;
  email: string;
  targetRole: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

interface JwtPayload {
  sub: string;
  email: string;
}

export function signAuthToken(userId: string, email: string): string {
  const { jwtSecret, jwtExpiresIn } = getEnv();
  if (!jwtSecret) {
    throw new AppError(
      500,
      'JWT_NOT_CONFIGURED',
      'JWT_SECRET is not configured on the server.'
    );
  }

  return jwt.sign({ sub: userId, email }, jwtSecret, {
    expiresIn: jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is empty.');
    }

    const { jwtSecret } = getEnv();
    if (!jwtSecret) {
      throw new AppError(
        500,
        'JWT_NOT_CONFIGURED',
        'JWT_SECRET is not configured on the server.'
      );
    }

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, jwtSecret) as JwtPayload;
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token.');
    }

    if (!decoded.sub || !mongoose.Types.ObjectId.isValid(decoded.sub)) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid token subject.');
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      throw new AppError(401, 'USER_NOT_FOUND', 'Account no longer exists.');
    }

    req.user = {
      id: user._id.toString(),
      objectId: user._id,
      name: user.name,
      email: user.email,
      targetRole: user.targetRole || '',
    };

    next();
  } catch (err) {
    next(err);
  }
}
