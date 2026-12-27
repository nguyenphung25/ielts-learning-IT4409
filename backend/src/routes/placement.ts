import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { createTest, lastResult, submitResult } from '../services/placement.ts';

export const placementRouter = Router();

const resultSchema = z.object({
  answers: z.array(z.object({ word: z.string().max(40), known: z.boolean() })).min(10).max(120),
}).strict();

placementRouter.get('/placement/test', async (_req, res) => {
  res.json(await createTest());
});

placementRouter.get('/placement/last', async (_req, res) => {
  res.json({ result: await lastResult(uid(res)) });
});

placementRouter.post('/placement/result', async (req, res) => {
  const { answers } = resultSchema.parse(req.body);
  res.json({ result: await submitResult(uid(res), answers) });
});
