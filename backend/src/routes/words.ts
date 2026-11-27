import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { lookup } from '../services/lookup.ts';
import { translate } from '../services/translate.ts';
import * as words from '../services/words.ts';

export const wordsRouter = Router();

wordsRouter.get('/lookup', async (req, res) => {
  const q = z
    .object({
      word: z.string().trim().min(1).max(60),
      sentence: z.string().max(500).optional(),
    })
    .parse(req.query);
  const result = await lookup(q.word, q.sentence);
  const saved = words.findWord(uid(res), result.word);
  res.json({ ...result, saved: saved ? words.toWord(saved) : null });
});

wordsRouter.post('/translate', async (req, res) => {
  const { text } = z.object({ text: z.string().trim().min(1).max(1000) }).parse(req.body);
  res.json({ text: await translate(text) });
});

const saveSchema = z.object({
  word: z.string().trim().min(1).max(60),
  meaningVi: z.string().max(300).optional(),
  ipa: z.string().max(100).optional(),
  audio: z.string().url().or(z.literal('')).optional(),
  pos: z.string().max(30).optional(),
  definition: z.string().max(500).optional(),
  sentence: z.string().max(500).optional(),
  sentenceVi: z.string().max(500).optional(),
  videoId: z.string().regex(/^[\w-]{11}$/).optional(),
  videoTime: z.number().min(0).optional(),
  source: z.enum(['video', 'manual', 'topic']).optional(),
});

wordsRouter.post('/words', (req, res) => {
  const out = words.saveWord(uid(res), saveSchema.parse(req.body));
  res.status(out.created ? 201 : 200).json(out);
});
