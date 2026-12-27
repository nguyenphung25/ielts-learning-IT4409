import { Router } from 'express';
import { uid } from '../lib/auth.ts';
import { getUserSettings, settingsSchema, updateUserSettings } from '../services/settings.ts';

export const settingsRouter = Router();
settingsRouter.get('/settings', async (_req, res) => {
  res.json(await getUserSettings(uid(res)));
});
settingsRouter.put('/settings', async (req, res) => {
  res.json(await updateUserSettings(uid(res), settingsSchema.parse(req.body)));
});
