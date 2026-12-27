import { Router } from 'express';
import { readCookie, requireAuth, setSessionCookie, uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import * as auth from '../services/auth.ts';

export const authRouter = Router();

// Giới hạn số lần đăng nhập sai liên tiếp theo IP + email (chống dò mật khẩu brute-force)
const LOGIN_WINDOW_MS = 15 * 60_000;
const LOGIN_MAX_FAILS = 15;
const loginFails = new Map<string, { count: number; resetAt: number }>();

function checkLoginLimit(key: string) {
  const now = Date.now();
  const entry = loginFails.get(key);
  if (!entry) return;
  if (now >= entry.resetAt) {
    loginFails.delete(key);
    return;
  }
  if (entry.count >= LOGIN_MAX_FAILS) {
    const mins = Math.max(1, Math.ceil((entry.resetAt - now) / 60_000));
    throw new HttpError(429, `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${mins} phút.`);
  }
}

function noteLoginFailure(key: string) {
  const now = Date.now();
  const entry = loginFails.get(key);
  if (!entry || now >= entry.resetAt) {
    loginFails.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  // Tránh phình bộ nhớ khi bị spam nhiều email ngẫu nhiên
  if (loginFails.size > 5000) {
    for (const [k, v] of loginFails) if (now >= v.resetAt) loginFails.delete(k);
  }
}

authRouter.get('/status', async (_req, res) => {
  res.json(await auth.authStatus());
});

authRouter.post('/register', async (req, res) => {
  const input = auth.registerSchema.parse(req.body);
  const remember = input.remember !== false;
  const out = await auth.registerWithVerification(input);
  if (out.needsVerification) {
    res.status(201).json({
      needsVerification: true,
      email: out.user.email,
      ...(out.alreadySent ? { alreadySent: true, waitSec: out.waitSec } : {}),
      ...(out.devCode ? { devCode: out.devCode } : {}),
    });
    return;
  }
  setSessionCookie(res, await auth.createSession(out.user.id, remember), remember ? auth.SESSION_MAX_AGE : undefined);
  res.status(201).json({ user: out.user });
});

authRouter.post('/verify-email', async (req, res) => {
  const input = auth.verifyEmailSchema.parse(req.body);
  const remember = input.remember !== false;
  const user = await auth.verifyEmail(input);
  setSessionCookie(res, await auth.createSession(user.id, remember), remember ? auth.SESSION_MAX_AGE : undefined);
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
  const limitKey = `${req.ip ?? 'local'}:${input.email}`;
  checkLoginLimit(limitKey);
  let user: auth.PublicUser;
  try {
    user = await auth.login(input);
  } catch (err) {
    if (err instanceof HttpError && err.status === 401) noteLoginFailure(limitKey);
    throw err;
  }
  loginFails.delete(limitKey);
  setSessionCookie(res, await auth.createSession(user.id, remember), remember ? auth.SESSION_MAX_AGE : undefined);
  res.json({ user });
});

authRouter.post('/logout', async (req, res) => {
  await auth.deleteSession(readCookie(req, 'sid'));
  res.clearCookie('sid', { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (_req, res) => {
  res.json({ user: res.locals.user });
});

authRouter.patch('/profile', requireAuth, async (req, res) => {
  res.json({ user: await auth.updateProfile(uid(res), auth.profileSchema.parse(req.body)) });
});

authRouter.post('/password', requireAuth, async (req, res) => {
  await auth.changePassword(uid(res), auth.passwordSchema.parse(req.body), readCookie(req, 'sid'));
  res.json({ ok: true });
});
