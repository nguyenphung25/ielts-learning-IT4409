import { Router } from 'express';
import { readCookie, requireAuth, setSessionCookie, uid } from '../lib/auth.ts';
import * as auth from '../services/auth.ts';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const user = await auth.register(auth.registerSchema.parse(req.body));
  setSessionCookie(res, auth.createSession(user.id), auth.SESSION_MAX_AGE);
  res.status(201).json({ user });
});

authRouter.post('/login', async (req, res) => {
  const user = await auth.login(auth.loginSchema.parse(req.body));
  setSessionCookie(res, auth.createSession(user.id), auth.SESSION_MAX_AGE);
  res.json({ user });
});

authRouter.post('/logout', (req, res) => {
  auth.deleteSession(readCookie(req, 'sid'));
  res.clearCookie('sid', { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (_req, res) => {
  res.json({ user: res.locals.user });
});

authRouter.patch('/profile', requireAuth, (req, res) => {
  res.json({ user: auth.updateProfile(uid(res), auth.profileSchema.parse(req.body)) });
});

authRouter.post('/password', requireAuth, async (req, res) => {
  await auth.changePassword(uid(res), auth.passwordSchema.parse(req.body), readCookie(req, 'sid'));
  res.json({ ok: true });
});
