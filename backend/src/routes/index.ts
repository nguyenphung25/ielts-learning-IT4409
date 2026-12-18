import { adminRouter } from './admin.ts';
import { homeRouter } from './home.ts';
import { Router } from 'express';
import { requireAuth } from '../lib/auth.ts';
import { authRouter } from './auth.ts';

export const api = Router();
api.get('/health', (_req, res) => res.json({ ok: true, version: process.env.APP_VERSION ?? 'dev' }));
api.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
api.use('/auth', authRouter);
api.use(requireAuth);
api.use(homeRouter);
api.use('/admin', adminRouter);
