import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import * as speaking from '../services/speaking-practice.ts';

export const speakingPracticeRouter = Router();

const sessionQuery = z.object({
  source: z.enum(['words', 'phrases', 'topic']).optional(),
  topicSlug: z.string().trim().min(1).max(100).optional(),
  count: z.coerce.number().int().min(1).max(30).optional(),
});

const attemptInput = z.object({
  targetType: z.enum(['word', 'phrase', 'topic']),
  targetText: z.string().min(1).max(300),
  spoken: z.string().trim().min(1).max(2000),
}).strict();

speakingPracticeRouter.get('/speaking/session', async (req, res) => {
  res.json(await speaking.createSpeakingSession(uid(res), sessionQuery.parse(req.query)));
});

speakingPracticeRouter.get('/speaking/stats', async (_req, res) => {
  res.json(await speaking.speakingStats(uid(res)));
});

speakingPracticeRouter.post('/speaking/attempts', async (req, res) => {
  res.json(await speaking.recordSpeakingAttempt(uid(res), attemptInput.parse(req.body)));
});
