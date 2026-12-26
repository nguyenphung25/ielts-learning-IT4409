import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import * as review from '../services/review.ts';

export const reviewRouter = Router();

reviewRouter.get('/review/due', (_req, res) => {
  res.json(review.dueCards(uid(res)));
});

reviewRouter.get('/review/hard', (_req, res) => {
  res.json({ cards: review.hardWords(uid(res)) });
});

const id = z.coerce.number().int().positive();
const ratingInput = z.object({
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
}).strict();

reviewRouter.get('/review/warmup', (_req, res) => {
  res.json(review.warmup(uid(res)));
});

reviewRouter.get('/review/phrases/due', (_req, res) => {
  res.json(review.duePhrases(uid(res)));
});

reviewRouter.post('/review/phrases/:id', (req, res) => {
  res.json(review.gradePhrase(uid(res), id.parse(req.params.id), ratingInput.parse(req.body).rating));
});

// Phải đăng ký trước '/review/:wordId' để 'undo' không bị hiểu là mã từ
reviewRouter.post('/review/undo', (_req, res) => {
  res.json(review.undoLastReview(uid(res)));
});

reviewRouter.post('/review/:wordId/reset', (req, res) => {
  const wordId = z.coerce.number().int().positive().parse(req.params.wordId);
  res.json(review.resetWordProgress(uid(res), wordId));
});

reviewRouter.post('/review/:wordId', (req, res) => {
  const wordId = z.coerce.number().int().positive().parse(req.params.wordId);
  const { rating } = z.object({
    rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  }).strict().parse(req.body);
  res.json(review.grade(uid(res), wordId, rating));
});
