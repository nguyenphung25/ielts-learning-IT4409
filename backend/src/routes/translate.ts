import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../lib/auth.ts';
import { providerStatus, testHymt, translateBatch, translatePatchSchema } from '../services/translate.ts';

export const translateRouter = Router();

translateRouter.post('/translate/batch', async (req, res) => {
  const { texts } = z.object({ texts: z.array(z.string().max(1000)).min(1).max(100) }).parse(req.body);
  res.json({ translations: await translateBatch(texts) });
});

translateRouter.get('/translate/providers', async (_req, res) => {
  res.json(await providerStatus());
});

translateRouter.post('/translate/hymt/test', requireAdmin, async (req, res) => {
  res.json(await testHymt(translatePatchSchema.parse(req.body ?? {})));
});
