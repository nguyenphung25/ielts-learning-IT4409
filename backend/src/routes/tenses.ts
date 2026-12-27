import { Router } from 'express';
import { z } from 'zod';
import { LESSON_IDS } from '../data/tenses/types.ts';
import { requireAdmin, uid } from '../lib/auth.ts';
import * as tenses from '../services/tenses.ts';

export const tensesRouter = Router();

const itemId = z.string().min(1).max(60);
const lessonId = z.enum(LESSON_IDS);

const sessionQuery = z.object({
  mode: z.enum(['mixed', 'recognize', 'speak', 'type', 'fix']).optional(),
  lesson: lessonId.optional(),
  count: z.coerce.number().int().min(4).max(30).optional(),
  speak: z.enum(['0', '1']).optional(),
});

const recognizeInput = z.object({ itemId, lessonId: lessonId.optional(), ok: z.boolean(), answer: z.string().max(300).optional() }).strict();

const checkInput = z.object({
  itemId,
  lessonId: lessonId.optional(),
  answer: z.string().trim().min(1).max(400),
  mode: z.enum(['speak', 'type', 'fix']).optional(),
  attempt: z.number().int().min(1).max(5).optional(),
}).strict();

const analyzeInput = z.object({ text: z.string().trim().min(1).max(6000) }).strict();
const writingInput = z.object({ promptId: z.string().min(1).max(60), text: z.string().trim().min(10).max(6000) }).strict();
const reportInput = z.object({ itemId, lessonId: lessonId.optional(), note: z.string().trim().min(1).max(500) }).strict();

tensesRouter.get('/tenses', async (_req, res) => {
  res.json(await tenses.overview(uid(res)));
});

tensesRouter.get('/tenses/lessons/:id', async (req, res) => {
  res.json(await tenses.lessonDetail(uid(res), String(req.params.id)));
});

tensesRouter.get('/tenses/session', async (req, res) => {
  const q = sessionQuery.parse(req.query);
  res.json(await tenses.createSession(uid(res), { ...q, speak: q.speak === '1' }));
});

tensesRouter.post('/tenses/recognize', async (req, res) => {
  res.json(await tenses.recordRecognition(uid(res), recognizeInput.parse(req.body)));
});

tensesRouter.post('/tenses/check', async (req, res) => {
  res.json(await tenses.checkAnswer(uid(res), checkInput.parse(req.body)));
});

tensesRouter.post('/tenses/analyze', (req, res) => {
  res.json(tenses.analyze(analyzeInput.parse(req.body).text));
});

tensesRouter.get('/tenses/prompts', (_req, res) => {
  res.json({ prompts: tenses.listPrompts() });
});

tensesRouter.get('/tenses/writings', async (_req, res) => {
  res.json({ writings: await tenses.listWritings(uid(res)) });
});

tensesRouter.post('/tenses/writings', async (req, res) => {
  res.status(201).json(await tenses.submitWriting(uid(res), writingInput.parse(req.body)));
});

tensesRouter.post('/tenses/reports', async (req, res) => {
  res.status(201).json(await tenses.reportError(uid(res), reportInput.parse(req.body)));
});

tensesRouter.get('/tenses/reports', requireAdmin, async (_req, res) => {
  res.json({ reports: await tenses.listReports() });
});

tensesRouter.get('/videos/:id/tenses', async (req, res) => {
  res.json(await tenses.videoTenses(String(req.params.id)));
});
