import { Router } from 'express';
import { uid } from '../lib/auth.ts';
import { listUpgrades, wordProfile } from '../services/profile.ts';

export const profileRouter = Router();

profileRouter.get('/profile/:term', (req, res) => {
  res.json({ profile: wordProfile(uid(res), req.params.term) });
});

profileRouter.get('/practice/upgrades', (_req, res) => {
  res.json({ items: listUpgrades(uid(res)) });
});
