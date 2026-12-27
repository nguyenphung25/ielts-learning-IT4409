import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp, XP } from '../services/activity.ts';
import { buildQuestions, loadItems, PRACTICE_MODES } from '../services/practice.ts';

export const practiceRouter = Router();

const modeSchema = z.enum(PRACTICE_MODES);

practiceRouter.post('/practice/session', async (req, res) => {
  const body = z.object({
    source: z.enum(['notebook', 'topic']),
    topicSlug: z.string().trim().min(1).max(80).optional(),
    mode: modeSchema,
    count: z.number().int().min(1).max(30).optional(),
    filter: z.enum(['all', 'learning', 'hard', 'new']).default('all'),
  }).strict().parse(req.body);
  const items = await loadItems(uid(res), body.source, body.topicSlug, body.filter);
  res.json({ questions: buildQuestions(items, body.mode, body.count) });
});

practiceRouter.post('/practice/result', async (req, res) => {
  const body = z.object({
    mode: modeSchema,
    total: z.number().int().min(1).max(30),
    correct: z.number().int().min(0).max(30),
    wrongWordIds: z.array(z.number().int().positive()).max(30).default([]),
  }).strict().parse(req.body);
  if (body.correct > body.total || body.wrongWordIds.length > body.total) {
    throw new HttpError(400, 'Kết quả bài luyện tập không hợp lệ');
  }
  const xp = body.correct * XP.practiceCorrect + (body.correct === body.total ? 5 : 0);
  await addXp(uid(res), xp, 'practice', body.total);
  res.json({ xp });
});
