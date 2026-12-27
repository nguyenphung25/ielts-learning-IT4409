import express, { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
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

fluencyRouter.get('/fluency/sessions', async (_req, res) => {
  res.json({ sessions: await fluency.listSessions(uid(res)) });
});

fluencyRouter.post('/fluency/sessions', async (req, res) => {
  res.status(201).json({ session: await fluency.createSession(uid(res), sessionInput.parse(req.body)) });
});

fluencyRouter.post('/fluency/sessions/:id/rounds', async (req, res) => {
  res.json(await fluency.saveRound(uid(res), id.parse(req.params.id), roundInput.parse(req.body)));
});

fluencyRouter.delete('/fluency/sessions/:id', async (req, res) => {
  await fluency.deleteSession(uid(res), id.parse(req.params.id));
  res.status(204).end();
});

fluencyRouter.put('/fluency/rounds/:id/audio', express.raw({ type: 'audio/*', limit: '15mb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new HttpError(415, 'Định dạng ghi âm không được hỗ trợ');
  await fluency.saveAudio(uid(res), id.parse(req.params.id), req.headers['content-type'] ?? '', req.body);
  res.status(204).end();
});

fluencyRouter.get('/fluency/rounds/:id/audio', async (req, res) => {
  const audio = await fluency.findAudio(uid(res), id.parse(req.params.id));
  res.type(audio.type).set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-cache' }).send(audio.data);
});
