import { Router } from 'express';
import { uid } from '../lib/auth.ts';
import { getUserSettings, settingsSchema, updateUserSettings } from '../services/settings.ts';

export const settingsRouter = Router();
settingsRouter.get('/settings', (_req, res) => res.json(getUserSettings(uid(res))));
settingsRouter.put('/settings', (req, res) => {
  res.json(updateUserSettings(uid(res), settingsSchema.parse(req.body)));
});
