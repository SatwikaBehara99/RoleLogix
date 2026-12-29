import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ChatHistory } from '../models/ChatHistory.js';
import { runAiAssistantChat } from '../services/aiAssistantService.js';

export const aiRouter = Router();
aiRouter.use(requireAuth);

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  sessionId: z.string().trim().min(1).max(100).optional().default('default'),
});

aiRouter.get('/history', async (req: AuthenticatedRequest, res, next) => {
  try {
    const sessionId =
      typeof req.query.sessionId === 'string' && req.query.sessionId.trim()
        ? req.query.sessionId.trim()
        : 'default';

    const messages = await ChatHistory.find({
      userId: req.user!.objectId,
      sessionId,
    })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    res.json({ sessionId, messages });
  } catch (err) {
    next(err);
  }
});

aiRouter.post(
  '/chat',
  validateBody(chatSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { message, sessionId } = req.body as z.infer<typeof chatSchema>;
      const result = await runAiAssistantChat({
        userId: req.user!.objectId,
        sessionId,
        message,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

aiRouter.delete('/history', async (req: AuthenticatedRequest, res, next) => {
  try {
    const sessionId =
      typeof req.query.sessionId === 'string' && req.query.sessionId.trim()
        ? req.query.sessionId.trim()
        : 'default';

    await ChatHistory.deleteMany({
      userId: req.user!.objectId,
      sessionId,
    });

    res.json({ cleared: true, sessionId });
  } catch (err) {
    next(err);
  }
});
