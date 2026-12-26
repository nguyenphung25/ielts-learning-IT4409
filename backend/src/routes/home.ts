import { Router } from 'express';
import { uid } from '../lib/auth.ts';
import { homeSummary, progressSummary } from '../services/home.ts';

export const homeRouter = Router();
homeRouter.get('/home', (_req, res) => res.json(homeSummary(uid(res))));
homeRouter.get('/progress', (_req, res) => res.json(progressSummary(uid(res))));
