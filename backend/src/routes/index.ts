import { Router } from 'express';
import { requireAuth, uid } from '../lib/auth.ts';
import { optionalModule } from '../modules.ts';
import { addXp, XP } from '../services/activity.ts';
import { adminRouter } from './admin.ts';
import { authRouter } from './auth.ts';
import { homeRouter } from './home.ts';

export const api = Router();
api.get('/health', (_req, res) => res.json({ ok: true, version: process.env.APP_VERSION ?? 'dev' }));
api.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
api.use('/auth', authRouter);
api.use(requireAuth);
api.use(homeRouter);
api.use('/admin', adminRouter);

// Gắn các tuyến đã được ghép vào nhánh hiện tại, luôn sau bước xác thực.
for (const name of ['settings', 'videos', 'words', 'review', 'practice', 'fluency', 'placement', 'difficulty', 'profile', 'tenses', 'speaking-practice', 'translate', 'push']) {
  const routes = await optionalModule<Record<string, Router>>(`routes/${name}`);
  // 'speaking-practice' → speakingPracticeRouter
  const exported = `${name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())}Router`;
  if (routes) api.use(routes[exported]);
}

const topics = await optionalModule<{ createTopicsRouter(getId: typeof uid): Router }>('routes/topics');
if (topics) api.use(topics.createTopicsRouter(uid));

const speakingDeps = { uid, addXp, XP };
const speaking = await optionalModule<{
  createSpeakingRouter(deps: typeof speakingDeps): Router;
}>('routes/speaking');
if (speaking) api.use(speaking.createSpeakingRouter(speakingDeps));
