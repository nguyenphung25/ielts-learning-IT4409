import { Router } from 'express';
import { z } from 'zod';
import { uid } from '../lib/auth.ts';
import { getVapid, pushStatus, sendTestPush, subscribe, subscriptionSchema, unsubscribe } from '../services/push.ts';

export const pushRouter = Router();

pushRouter.get('/push/public-key', (_req, res) => {
  res.json({ publicKey: getVapid().publicKey, ...pushStatus(uid(res)) });
});

pushRouter.post('/push/subscribe', (req, res) => {
  res.json(subscribe(uid(res), subscriptionSchema.parse(req.body), req.get('user-agent')));
});

pushRouter.post('/push/unsubscribe', (req, res) => {
  const { endpoint } = z.object({ endpoint: z.string().max(2000) }).parse(req.body);
  res.json(unsubscribe(uid(res), endpoint));
});

pushRouter.post('/push/test', async (_req, res) => {
  res.json(await sendTestPush(uid(res)));
});
