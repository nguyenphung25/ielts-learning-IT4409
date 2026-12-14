import { Router } from 'express';

export const api = Router();
api.get('/health', (_req, res) => res.json({ ok: true, version: process.env.APP_VERSION ?? 'dev' }));
