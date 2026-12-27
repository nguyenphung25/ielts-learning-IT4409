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
      word: z.string().trim().min(1).max(160),
      sentence: z.string().max(500).optional(),
    })
    .parse(req.query);
  const result = await lookup(q.word, q.sentence);
  const saved = result.word.length <= 60 ? words.findWord(uid(res), result.word) : undefined;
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

const idParam = z.coerce.number().int().positive();

wordsRouter.get('/words', (req, res) => {
  const p = z
    .object({
      q: z.string().trim().max(60).optional(),
      status: z.enum(['new', 'learning', 'known']).optional(),
      sort: z.enum(['newest', 'az', 'due']).optional(),
      source: z.enum(['video', 'manual', 'topic']).optional(),
    })
    .parse(req.query);
  res.json(words.listWords(uid(res), p));
});

wordsRouter.patch('/words/:id', (req, res) => {
  const body = z
    .object({
      meaningVi: z.string().max(300).optional(),
      note: z.string().max(1000).optional(),
      known: z.boolean().optional(),
    })
    .parse(req.body);
  res.json({ word: words.updateWord(uid(res), idParam.parse(req.params.id), body) });
});

wordsRouter.delete('/words/:id', (req, res) => {
  words.deleteWord(uid(res), idParam.parse(req.params.id));
  res.json({ ok: true });
});

const phraseSchema = z.object({
  phrase: z.string().trim().min(1).max(300),
  meaningVi: z.string().max(500).optional(),
  note: z.string().max(1000).optional(),
  sentence: z.string().max(500).optional(),
  videoId: z.string().regex(/^[\w-]{11}$/).optional(),
  videoTime: z.number().min(0).optional(),
});

wordsRouter.get('/phrases', (req, res) => {
  const { q } = z.object({ q: z.string().trim().max(60).optional() }).parse(req.query);
  res.json(words.listPhrases(uid(res), q));
});

wordsRouter.post('/phrases', async (req, res) => {
  const phrase = await words.addPhrase(uid(res), phraseSchema.parse(req.body));
  res.status(201).json({ phrase });
});

wordsRouter.delete('/phrases/:id', (req, res) => {
  words.deletePhrase(uid(res), idParam.parse(req.params.id));
  res.json({ ok: true });
});
