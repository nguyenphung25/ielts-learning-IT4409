import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import * as review from '../services/review.ts';
import { fillMissingMeanings } from '../services/words.ts';

export const reviewRouter = Router();

reviewRouter.get('/review/due', async (_req, res) => {
  await fillMissingMeanings(uid(res));
  res.json(await review.dueCards(uid(res)));
});

reviewRouter.get('/review/hard', async (_req, res) => {
  await fillMissingMeanings(uid(res));
  res.json({ cards: await review.hardWords(uid(res)) });
});

const id = z.coerce.number().int().positive();
const ratingInput = z.object({
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
}).strict();

reviewRouter.get('/review/warmup', async (_req, res) => {
  await fillMissingMeanings(uid(res));
  res.json(await review.warmup(uid(res)));
});

reviewRouter.get('/review/phrases/due', async (_req, res) => {
  await fillMissingMeanings(uid(res));
  res.json(await review.duePhrases(uid(res)));
});

reviewRouter.post('/review/phrases/:id', async (req, res) => {
  res.json(await review.gradePhrase(uid(res), id.parse(req.params.id), ratingInput.parse(req.body).rating));
});

// Phải đăng ký trước '/review/:wordId' để 'undo' không bị hiểu là mã từ
reviewRouter.post('/review/undo', async (_req, res) => {
  res.json(await review.undoLastReview(uid(res)));
});

reviewRouter.post('/review/:wordId/reset', async (req, res) => {
  const wordId = z.coerce.number().int().positive().parse(req.params.wordId);
  res.json(await review.resetWordProgress(uid(res), wordId));
});

reviewRouter.post('/review/:wordId', async (req, res) => {
  const wordId = z.coerce.number().int().positive().parse(req.params.wordId);
  const { rating } = z.object({
    rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  }).strict().parse(req.body);
  res.json(await review.grade(uid(res), wordId, rating));
});
