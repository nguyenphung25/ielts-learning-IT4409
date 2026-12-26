import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { getVideoDifficulty } from '../services/difficulty.ts';

export const difficultyRouter = Router();

const videoId = z.string().regex(/^[\w-]{11}$/, 'Mã video không hợp lệ');

difficultyRouter.get('/videos/:id/difficulty', async (req, res) => {
  res.json(await getVideoDifficulty(uid(res), videoId.parse(req.params.id)));
});
