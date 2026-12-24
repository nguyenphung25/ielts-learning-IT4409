import { Router, type ErrorRequestHandler, type Response } from 'express';
import { z } from 'zod';
import { addToNotebook, getTopic, listTopics, markSeen, TopicNotFoundError } from '../services/topics.ts';

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/, 'Chủ đề không hợp lệ');
const wordId = z.number().int().positive();
const addBody = z.object({ wordIds: z.array(wordId).max(200).optional() });
const seenBody = z.object({ topicWordId: wordId, known: z.boolean() });

const handleTopicError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error instanceof TopicNotFoundError) {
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

  router.use(handleTopicError);
  return router;
}
