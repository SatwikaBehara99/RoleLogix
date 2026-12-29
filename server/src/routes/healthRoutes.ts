import { Router } from 'express';
import mongoose from 'mongoose';
import { isCloudinaryConfigured, isGeminiConfigured } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const mongoState = mongoose.connection.readyState;
  const mongoConnected = mongoState === 1;

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    integrations: {
      mongodb: {
        configured: Boolean(process.env.MONGODB_URI) || mongoConnected,
        connected: mongoConnected,
      },
      cloudinary: {
        configured: isCloudinaryConfigured(),
      },
      gemini: {
        configured: isGeminiConfigured(),
      },
    },
  });
});
