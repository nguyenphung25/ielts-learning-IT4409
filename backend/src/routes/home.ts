import { Router } from 'express';
import { uid } from '../lib/auth.ts';
import { homeSummary, progressSummary } from '../services/home.ts';

export const homeRouter = Router();
homeRouter.get('/home', async (_req, res) => {
  res.json(await homeSummary(uid(res)));
});
homeRouter.get('/progress', async (_req, res) => {
  res.json(await progressSummary(uid(res)));
});
