import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import * as fluency from '../services/fluency.ts';

export const fluencyRouter = Router();

const id = z.coerce.number().int().positive();

const sessionInput = z.object({
  topicId: z.string().max(100).optional(),
  customTitle: z.string().trim().max(200).optional(),
  mode: z.enum(['standard', 'quick']).optional(),
}).strict();

const roundInput = z.object({
  roundNo: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  targetSec: z.number().int().positive(),
  durationSec: z.number().positive().max(300),
  transcript: z.string().max(20_000),
}).strict();

fluencyRouter.get('/fluency/topics', (_req, res) => {
  res.json({ topics: fluency.listTopics() });
});

fluencyRouter.get('/fluency/sessions', (_req, res) => {
  res.json({ sessions: fluency.listSessions(uid(res)) });
});

fluencyRouter.post('/fluency/sessions', (req, res) => {
  res.status(201).json({ session: fluency.createSession(uid(res), sessionInput.parse(req.body)) });
});

fluencyRouter.post('/fluency/sessions/:id/rounds', (req, res) => {
  res.json(fluency.saveRound(uid(res), id.parse(req.params.id), roundInput.parse(req.body)));
});

fluencyRouter.delete('/fluency/sessions/:id', (req, res) => {
  fluency.deleteSession(uid(res), id.parse(req.params.id));
  res.status(204).end();
});
