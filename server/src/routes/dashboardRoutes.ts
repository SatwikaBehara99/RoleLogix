import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { getDashboardData } from '../services/analyticsService.js';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = await getDashboardData(req.user!.objectId);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
