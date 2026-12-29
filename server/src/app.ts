import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { sanitizeMiddleware } from './middleware/validate.js';
import { aiRouter } from './routes/aiRoutes.js';
import { applicationRouter } from './routes/applicationRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { dashboardRouter } from './routes/dashboardRoutes.js';
import { healthRouter } from './routes/healthRoutes.js';
import { jobDescriptionRouter } from './routes/jobDescriptionRoutes.js';
import { reminderRouter } from './routes/reminderRoutes.js';
import { resumeRouter } from './routes/resumeRoutes.js';

export function createApp() {
  const app = express();
  const env = getEnv();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl.split(',').map((item) => item.trim()),
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeMiddleware);

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  });

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  });

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authLimiter, authRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/applications', applicationRouter);
  app.use('/api/resumes', resumeRouter);
  app.use('/api/job-descriptions', jobDescriptionRouter);
  app.use('/api/reminders', reminderRouter);
  app.use('/api/ai', aiLimiter, aiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
