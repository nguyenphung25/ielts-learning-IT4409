import { Router } from 'express';
import { uid } from '../lib/auth.ts';
import { listUpgrades, wordProfile } from '../services/profile.ts';

export const profileRouter = Router();

profileRouter.get('/profile/:term', async (req, res) => {
  res.json({ profile: await wordProfile(uid(res), req.params.term) });
});

profileRouter.get('/practice/upgrades', async (_req, res) => {
  res.json({ items: await listUpgrades(uid(res)) });
});
