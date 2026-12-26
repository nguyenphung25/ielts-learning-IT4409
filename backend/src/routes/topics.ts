import { Router, type ErrorRequestHandler, type Response } from 'express';
import { z } from 'zod';
import {
  addToNotebook, addWordToCustomTopic, createCustomTopic, deleteCustomTopic, getTopic, listTopics, markSeen,
  removeWordFromCustomTopic, TopicConflictError, TopicForbiddenError, TopicNotFoundError,
} from '../services/topics.ts';

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/, 'Chủ đề không hợp lệ');
const wordId = z.number().int().positive();
const addBody = z.object({ wordIds: z.array(wordId).max(200).optional() });
const seenBody = z.object({ topicWordId: wordId, known: z.boolean() });
const topicBody = z.object({ name: z.string().trim().min(1).max(60), description: z.string().trim().max(200).optional() });
const wordBody = z.object({
  word: z.string().trim().min(1).max(60),
  meaningVi: z.string().trim().min(1).max(300),
  ipa: z.string().trim().max(100).optional(),
  example: z.string().trim().max(500).optional(),
});
const wordIdParam = z.coerce.number().int().positive();

const handleTopicError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error instanceof TopicNotFoundError || error instanceof TopicForbiddenError || error instanceof TopicConflictError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: 'Dữ liệu chủ đề không hợp lệ' });
    return;
  }
  next(error);
};

/** Gắn sau middleware tài khoản ở /api. */
export function createTopicsRouter(uid: (res: Response) => number) {
  const router = Router();

  router.get('/topics', (_req, res) => {
    res.json(listTopics(uid(res)));
  });

  router.get('/topics/:slug', (req, res) => {
    res.json(getTopic(uid(res), slug.parse(req.params.slug)));
  });

  router.post('/topics/:slug/add', (req, res) => {
    const { wordIds } = addBody.parse(req.body ?? {});
    res.json(addToNotebook(uid(res), slug.parse(req.params.slug), wordIds));
  });

  router.post('/topics/:slug/seen', (req, res) => {
    const { topicWordId, known } = seenBody.parse(req.body);
    markSeen(uid(res), slug.parse(req.params.slug), topicWordId, known);
    res.json({ ok: true });
  });

  router.post('/topics', (req, res) => {
    res.status(201).json(createCustomTopic(uid(res), topicBody.parse(req.body)));
  });

  router.delete('/topics/:slug', (req, res) => {
    deleteCustomTopic(uid(res), slug.parse(req.params.slug));
    res.json({ ok: true });
  });

  router.post('/topics/:slug/words', (req, res) => {
    res.status(201).json(addWordToCustomTopic(uid(res), slug.parse(req.params.slug), wordBody.parse(req.body)));
  });

  router.delete('/topics/:slug/words/:wordId', (req, res) => {
    removeWordFromCustomTopic(uid(res), slug.parse(req.params.slug), wordIdParam.parse(req.params.wordId));
    res.json({ ok: true });
  });

  router.use(handleTopicError);
  return router;
}
