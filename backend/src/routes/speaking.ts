import { Router, type Request, type Response } from 'express';
import { z } from 'zod';

interface SpeakingDependencies {
  uid(res: Response): number;
  addXp(userId: number, xp: number, activity: 'shadow' | 'dictation'): void | Promise<void>;
  XP: { shadowSentence: number; dictationCorrect: number };
}

const result = z.object({
  videoId: z.string().regex(/^[\w-]{11}$/),
  sentenceIndex: z.number().int().nonnegative(),
  score: z.number().min(0).max(1),
});

/** Gắn sau middleware tài khoản ở /api. */
export function createSpeakingRouter({ uid, addXp, XP }: SpeakingDependencies) {
  const router = Router();

  function submit(activity: 'shadow' | 'dictation', reward: (score: number) => number) {
    return async (req: Request, res: Response) => {
      const payload = result.safeParse(req.body);
      if (!payload.success) {
        res.status(400).json({ error: 'Kết quả luyện tập không hợp lệ' });
        return;
      }
      const xp = reward(payload.data.score);
      await addXp(uid(res), xp, activity);
      res.json({ xp });
    };
  }

  router.post('/shadowing/result', submit('shadow', (score) => score >= 0.8 ? XP.shadowSentence : 0));
  router.post('/dictation/result', submit('dictation', (score) => score === 1 ? XP.dictationCorrect : score >= 0.7 ? 2 : 0));
  return router;
}
