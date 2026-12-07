import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp, XP } from '../services/activity.ts';
import { buildQuestions, loadItems } from '../services/practice.ts';

export const practiceRouter = Router();

const modeSchema = z.enum(['choice', 'cloze', 'listen']);

practiceRouter.post('/practice/session', (req, res) => {
  const body = z.object({
    source: z.enum(['notebook', 'topic']),
    topicSlug: z.string().trim().min(1).max(80).optional(),
    mode: modeSchema,
    count: z.number().int().min(1).max(30).default(10),
  }).strict().parse(req.body);
  res.json({
    questions: buildQuestions(loadItems(uid(res), body.source, body.topicSlug), body.mode, body.count),
  });
});

practiceRouter.post('/practice/result', (req, res) => {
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
  addXp(uid(res), xp, 'practice', body.total);
  res.json({ xp });
});
