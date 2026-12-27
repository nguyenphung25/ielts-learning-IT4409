import { Router } from 'express';
import { readCookie, requireAuth, setSessionCookie, uid } from '../lib/auth.ts';
import * as auth from '../services/auth.ts';

export const authRouter = Router();

authRouter.get('/status', (_req, res) => {
  res.json(auth.authStatus());
});

authRouter.post('/register', async (req, res) => {
  const input = auth.registerSchema.parse(req.body);
  const remember = input.remember !== false;
  const out = await auth.registerWithVerification(input);
  if (out.needsVerification) {
    res.status(201).json({
      needsVerification: true,
      email: out.user.email,
      ...(out.devCode ? { devCode: out.devCode } : {}),
    });
    return;
  }
  setSessionCookie(res, auth.createSession(out.user.id, remember), remember ? auth.SESSION_MAX_AGE : undefined);
  res.status(201).json({ user: out.user });
});

authRouter.post('/verify-email', (req, res) => {
  const input = auth.verifyEmailSchema.parse(req.body);
  const remember = input.remember !== false;
  const user = auth.verifyEmail(input);
  setSessionCookie(res, auth.createSession(user.id, remember), remember ? auth.SESSION_MAX_AGE : undefined);
  res.json({ user });
});

authRouter.post('/resend-verification', async (req, res) => {
  const { email } = auth.emailOnlySchema.parse(req.body);
  res.json(await auth.resendVerification(email));
});

authRouter.post('/forgot-password', async (req, res) => {
  const { email } = auth.emailOnlySchema.parse(req.body);
  res.json(await auth.forgotPassword(email));
});

authRouter.post('/reset-password', async (req, res) => {
  res.json(await auth.resetPassword(auth.resetPasswordSchema.parse(req.body)));
});

authRouter.post('/login', async (req, res) => {
  const input = auth.loginSchema.parse(req.body);
  const remember = input.remember !== false;
  const user = await auth.login(input);
  setSessionCookie(res, auth.createSession(user.id, remember), remember ? auth.SESSION_MAX_AGE : undefined);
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
