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

tensesRouter.get('/tenses', (_req, res) => {
  res.json(tenses.overview(uid(res)));
});

tensesRouter.get('/tenses/lessons/:id', (req, res) => {
  res.json(tenses.lessonDetail(uid(res), String(req.params.id)));
});

tensesRouter.get('/tenses/session', (req, res) => {
  const q = sessionQuery.parse(req.query);
  res.json(tenses.createSession(uid(res), { ...q, speak: q.speak === '1' }));
});

tensesRouter.post('/tenses/recognize', (req, res) => {
  res.json(tenses.recordRecognition(uid(res), recognizeInput.parse(req.body)));
});

tensesRouter.post('/tenses/check', (req, res) => {
  res.json(tenses.checkAnswer(uid(res), checkInput.parse(req.body)));
});

tensesRouter.post('/tenses/analyze', (req, res) => {
  res.json(tenses.analyze(analyzeInput.parse(req.body).text));
});

tensesRouter.get('/tenses/prompts', (_req, res) => {
  res.json({ prompts: tenses.listPrompts() });
});

tensesRouter.get('/tenses/writings', (_req, res) => {
  res.json({ writings: tenses.listWritings(uid(res)) });
});

tensesRouter.post('/tenses/writings', (req, res) => {
  res.status(201).json(tenses.submitWriting(uid(res), writingInput.parse(req.body)));
});

tensesRouter.post('/tenses/reports', (req, res) => {
  res.status(201).json(tenses.reportError(uid(res), reportInput.parse(req.body)));
});

tensesRouter.get('/tenses/reports', requireAdmin, (_req, res) => {
  res.json({ reports: tenses.listReports() });
});

tensesRouter.get('/videos/:id/tenses', async (req, res) => {
  res.json(await tenses.videoTenses(String(req.params.id)));
});
