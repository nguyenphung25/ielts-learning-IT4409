import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import { config } from '../config.ts';
import { get, run, tx } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { hasMailProvider, sendOtpEmail, type OtpPurpose } from './mail.ts';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [alg, saltB64, hashB64] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length);
  // So sánh thời gian hằng: không lộ thông tin qua thời gian phản hồi
  return crypto.timingSafeEqual(actual, expected);
}

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Hãy nhập tên').max(60, 'Tên tối đa 60 ký tự'),
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự').max(200, 'Mật khẩu tối đa 200 ký tự'),
  remember: z.boolean().optional(),
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1, 'Hãy nhập mật khẩu').max(200, 'Mật khẩu tối đa 200 ký tự'),
  remember: z.boolean().optional(),
});

export const profileSchema = z.object({ name: registerSchema.shape.name });
export const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Hãy nhập mật khẩu hiện tại').max(200, 'Mật khẩu tối đa 200 ký tự'),
  newPassword: registerSchema.shape.password,
});

const otpCode = z.string().trim().regex(/^\d{6}$/, 'Mã xác thực gồm đúng 6 chữ số');
export const verifyEmailSchema = z.object({
  email: registerSchema.shape.email,
  code: otpCode,
  remember: z.boolean().optional(),
});
export const emailOnlySchema = z.object({
  email: registerSchema.shape.email,
});
export const resetPasswordSchema = z.object({
  email: registerSchema.shape.email,
  code: otpCode,
  newPassword: registerSchema.shape.password,
});

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'user';
}

/** Có bắt buộc xác thực email OTP khi đăng ký mới không */
export function isEmailVerificationRequired(): boolean {
  const flag = process.env.REQUIRE_EMAIL_VERIFICATION?.trim().toLowerCase();
  if (flag === 'false' || flag === '0') return false;
  if (flag === 'true' || flag === '1') return true;
  // Giữ tương thích với các bộ test cũ chạy trong NODE_TEST_CONTEXT
  if (process.env.NODE_TEST_CONTEXT) return false;
  // Bật tự động ở local dev (in mã ra console để test) và khi production đã cấu hình Resend/Brevo
  return hasMailProvider() || !config.isProd;
}

export async function authStatus() {
  const allow = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
  const count = (await get<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n;
  return {
    hasUsers: count > 0,
    registrationOpen: count === 0 || allow?.value === 'true',
    emailVerificationRequired: isEmailVerificationRequired(),
    mailConfigured: hasMailProvider(),
  };
}

/**
 * Đảm bảo luôn có 1 tài khoản quản trị riêng khi khởi động server thật.
 * Có thể cấu hình qua ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME trong môi trường / .env.
 * Nếu đổi ADMIN_EMAIL / ADMIN_PASSWORD trong env, tự đồng bộ tài khoản quản trị mặc định.
 */
export async function ensureDefaultAdmin() {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD;
  const email = envEmail || 'admin@ieltslearn.local';
  const name = (process.env.ADMIN_NAME ?? 'Quản trị viên').trim() || 'Quản trị viên';
  const password = envPassword ?? 'Admin@123456';

  const existing = await get<{ id: number; password_hash: string; role: string; email_verified: number }>(
    'SELECT id, password_hash, role, email_verified FROM users WHERE email = ?',
    email,
  );
  if (existing) {
    const needPw = Boolean(envPassword && !(await verifyPassword(envPassword, existing.password_hash)));
    if (existing.role !== 'admin' || existing.email_verified !== 1 || needPw) {
      const hash = needPw ? await hashPassword(password) : existing.password_hash;
      await run("UPDATE users SET role = 'admin', email_verified = 1, password_hash = ? WHERE id = ?", hash, existing.id);
    }
    return { created: false, email };
  }

  // Nếu đổi ADMIN_EMAIL từ mặc định 'admin@ieltslearn.local' sang email mới → cập nhật trực tiếp bản ghi admin mặc định
  if (envEmail && envEmail !== 'admin@ieltslearn.local') {
    const legacy = await get<{ id: number }>("SELECT id FROM users WHERE email = 'admin@ieltslearn.local' AND role = 'admin'");
    if (legacy) {
      const hash = await hashPassword(password);
      await run(
        "UPDATE users SET email = ?, name = ?, password_hash = ?, role = 'admin', email_verified = 1 WHERE id = ?",
        email,
        name,
        hash,
        legacy.id,
      );
      return { created: false, email };
    }
  }

  const hasAdmin = (await get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"))!.n > 0;
  if (hasAdmin && !envEmail) return { created: false, email };

  const hash = await hashPassword(password);
  await run(
    "INSERT INTO users (email, name, password_hash, role, email_verified) VALUES (?, ?, ?, 'admin', 1)",
    email,
    name,
    hash,
  );
  return { created: true, email };
}

/**
 * Tạo sẵn tài khoản học viên dùng thử (đã xác thực email) nếu có cấu hình DEMO_EMAIL & DEMO_PASSWORD.
 */
export async function ensureDemoUser() {
  const email = process.env.DEMO_EMAIL?.trim().toLowerCase();
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password || password.length < 8) return { created: false, email: email || null };
  const name = (process.env.DEMO_NAME ?? 'Học viên dùng thử').trim() || 'Học viên dùng thử';
  const existing = await get<{ id: number; email_verified: number }>(
    'SELECT id, email_verified FROM users WHERE email = ?',
    email,
  );
  if (existing) {
    if (existing.email_verified !== 1) {
      await run('UPDATE users SET email_verified = 1 WHERE id = ?', existing.id);
    }
    return { created: false, email };
  }
  const hash = await hashPassword(password);
  await run(
    "INSERT INTO users (email, name, password_hash, role, email_verified) VALUES (?, ?, ?, 'user', 1)",
    email,
    name,
    hash,
  );
  return { created: true, email };
}

export async function registerWithVerification(
  input: z.infer<typeof registerSchema>,
): Promise<{ user: PublicUser; needsVerification: boolean; alreadySent?: boolean; waitSec?: number; devCode?: string }> {
  const requireVerify = isEmailVerificationRequired();
  const hash = await hashPassword(input.password);
  const result = await tx(async () => {
    const allow = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
    const count = (await get<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n;
    const hasAdmin = (await get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"))!.n > 0;
    if (count > 0 && allow?.value !== 'true') throw new HttpError(403, 'Đăng ký đang tạm đóng');

    const existing = await get<{ id: number; name: string; email_verified: number; role: 'admin' | 'user' }>(
      'SELECT id, name, email_verified, role FROM users WHERE email = ?',
      input.email,
    );
    if (existing) {
      if (existing.email_verified === 1 || !requireVerify) throw new HttpError(409, 'Email đã được dùng');
      // Nếu mã OTP vừa mới gửi trong vòng 60s → giữ nguyên tài khoản & mã cũ để người dùng vào màn hình nhập OTP ngay
      const waitSec = await otpCooldownRemaining(existing.id, 'verify_email');
      if (waitSec > 0) {
        return {
          user: { id: existing.id, email: input.email, name: existing.name, role: existing.role },
          alreadySent: true as const,
          waitSec,
        };
      }
      // Tài khoản đăng ký dở chưa xác thực (hết cooldown) → cập nhật lại tên/mật khẩu và gửi mã mới
      await run('UPDATE users SET name = ?, password_hash = ? WHERE id = ?', input.name, hash, existing.id);
      return { user: { id: existing.id, email: input.email, name: input.name, role: existing.role }, alreadySent: false as const, waitSec: 0 };
    }

    // Khi chưa có tài khoản nào (vd. test trống), tài khoản đầu là admin; khi đã có admin riêng thì mọi tài khoản đăng ký mới là học viên
    const role: PublicUser['role'] = count === 0 && !hasAdmin ? 'admin' : 'user';
    const verified = requireVerify ? 0 : 1;
    const inserted = (await get<{ id: number }>(
      'INSERT INTO users (email, name, password_hash, role, email_verified) VALUES (?, ?, ?, ?, ?) RETURNING id',
      input.email, input.name, hash, role, verified,
    ))!;
    return { user: { id: inserted.id, email: input.email, name: input.name, role }, alreadySent: false as const, waitSec: 0 };
  });

  if (!requireVerify) return { user: result.user, needsVerification: false };
  if (result.alreadySent) return { user: result.user, needsVerification: true, alreadySent: true, waitSec: result.waitSec };

  const sent = await issueOtp(result.user.id, result.user.email, result.user.name, 'verify_email');
  return { user: result.user, needsVerification: true, ...(sent.devCode ? { devCode: sent.devCode } : {}) };
}

/** Giữ tương thích ngược cho các caller/test gọi trực tiếp auth.register() */
export async function register(input: z.infer<typeof registerSchema>): Promise<PublicUser> {
  return (await registerWithVerification(input)).user;
}

export async function login(input: z.infer<typeof loginSchema>): Promise<PublicUser> {
  const row = await get<PublicUser & { password_hash: string; email_verified: number }>(
    'SELECT * FROM users WHERE email = ?',
    input.email,
  );
  // Cùng một thông báo cho "sai email" và "sai mật khẩu" → không cho dò email có tồn tại
  if (!row || !(await verifyPassword(input.password, row.password_hash))) {
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  if (row.email_verified === 0) {
    throw new HttpError(
      403,
      'Email chưa được xác thực. Vui lòng nhập mã OTP 6 số đã gửi tới email của bạn.',
      'EMAIL_NOT_VERIFIED',
    );
  }
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

// ---------- Mã OTP xác thực email & quên mật khẩu ----------

const OTP_TTL_MS = 15 * 60_000;
const OTP_COOLDOWN_MS = 60_000;
const OTP_MAX_ATTEMPTS = 5;

const otpHash = (purpose: OtpPurpose, userId: number, code: string) =>
  sha256(`${purpose}:${userId}:${code}`);

async function otpCooldownRemaining(userId: number, purpose: OtpPurpose): Promise<number> {
  const latest = await get<{ created_at: string }>(
    'SELECT created_at FROM auth_otps WHERE user_id = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    userId,
    purpose,
  );
  if (!latest) return 0;
  const elapsed = Date.now() - new Date(`${latest.created_at.replace(' ', 'T')}Z`).getTime();
  if (elapsed >= 0 && elapsed < OTP_COOLDOWN_MS) {
    return Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
  }
  return 0;
}

async function issueOtp(userId: number, email: string, name: string, purpose: OtpPurpose) {
  const wait = await otpCooldownRemaining(userId, purpose);
  if (wait > 0) {
    throw new HttpError(429, `Vui lòng đợi ${wait} giây trước khi gửi lại mã.`);
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  const insertedId = await tx(async () => {
    await run('DELETE FROM auth_otps WHERE user_id = ? AND purpose = ?', userId, purpose);
    const r = (await get<{ id: number }>(
      'INSERT INTO auth_otps (user_id, purpose, code_hash, expires_at) VALUES (?, ?, ?, ?) RETURNING id',
      userId, purpose, otpHash(purpose, userId, code), expiresAt,
    ))!;
    return r.id;
  });

  try {
    return await sendOtpEmail(email, name, purpose, code);
  } catch (err) {
    // Gửi email thất bại → xoá bản ghi OTP để người dùng không bị dính cooldown 60s
    await run('DELETE FROM auth_otps WHERE id = ?', insertedId);
    throw err;
  }
}

async function consumeOtp(userId: number, purpose: OtpPurpose, code: string) {
  const row = await get<{ id: number; code_hash: string; attempts: number; expires_at: string }>(
    'SELECT id, code_hash, attempts, expires_at FROM auth_otps WHERE user_id = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    userId,
    purpose,
  );
  if (!row) throw new HttpError(400, 'Mã xác thực không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi lại mã mới.');
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await run('DELETE FROM auth_otps WHERE id = ?', row.id);
    throw new HttpError(400, 'Mã xác thực đã hết hạn (sau 15 phút). Hãy bấm gửi lại mã mới.');
  }
  const expected = Buffer.from(row.code_hash, 'hex');
  const actual = Buffer.from(otpHash(purpose, userId, code), 'hex');
  const ok = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  if (!ok) {
    const nextAttempts = row.attempts + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await run('DELETE FROM auth_otps WHERE id = ?', row.id);
      throw new HttpError(400, 'Bạn đã nhập sai quá 5 lần. Mã đã bị huỷ — hãy yêu cầu mã mới.');
    }
    await run('UPDATE auth_otps SET attempts = ? WHERE id = ?', nextAttempts, row.id);
    throw new HttpError(400, `Mã OTP không đúng (còn ${OTP_MAX_ATTEMPTS - nextAttempts} lần thử).`);
  }
  await run('DELETE FROM auth_otps WHERE user_id = ? AND purpose = ?', userId, purpose);
}

export async function verifyEmail(input: z.infer<typeof verifyEmailSchema>): Promise<PublicUser> {
  const { email, code } = verifyEmailSchema.parse(input);
  const row = await get<PublicUser & { email_verified: number }>(
    'SELECT id, email, name, role, email_verified FROM users WHERE email = ?',
    email,
  );
  if (!row) throw new HttpError(400, 'Mã xác thực không hợp lệ hoặc đã hết hạn.');
  if (row.email_verified === 1) return { id: row.id, email: row.email, name: row.name, role: row.role };

  await tx(async () => {
    await consumeOtp(row.id, 'verify_email', code);
    await run('UPDATE users SET email_verified = 1 WHERE id = ?', row.id);
  });
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export async function resendVerification(emailInput: string) {
  const { email } = emailOnlySchema.parse({ email: emailInput });
  const row = await get<{ id: number; name: string; email_verified: number }>(
    'SELECT id, name, email_verified FROM users WHERE email = ?',
    email,
  );
  if (!row || row.email_verified === 1) {
    return { ok: true as const };
  }
  const sent = await issueOtp(row.id, email, row.name, 'verify_email');
  return { ok: true as const, ...(sent.devCode ? { devCode: sent.devCode } : {}) };
}

export async function forgotPassword(emailInput: string) {
  const { email } = emailOnlySchema.parse({ email: emailInput });
  const row = await get<{ id: number; name: string }>('SELECT id, name FROM users WHERE email = ?', email);
  const message = 'Nếu email đã đăng ký, mã đặt lại mật khẩu 6 số đã được gửi tới hộp thư của bạn.';
  if (!row) return { ok: true as const, message };
  // Không trả 429 để tránh lộ email nào đã đăng ký; trong 60s chỉ giữ mã cũ và trả phản hồi chung
  if ((await otpCooldownRemaining(row.id, 'reset_password')) > 0) {
    return { ok: true as const, message };
  }

  const sent = await issueOtp(row.id, email, row.name, 'reset_password');
  return { ok: true as const, message, ...(sent.devCode ? { devCode: sent.devCode } : {}) };
}

export async function resetPassword(input: z.infer<typeof resetPasswordSchema>) {
  const { email, code, newPassword } = resetPasswordSchema.parse(input);
  const row = await get<{ id: number }>('SELECT id FROM users WHERE email = ?', email);
  if (!row) throw new HttpError(400, 'Mã xác thực không hợp lệ hoặc đã hết hạn.');

  const hash = await hashPassword(newPassword);
  await tx(async () => {
    await consumeOtp(row.id, 'reset_password', code);
    await run('UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?', hash, row.id);
    // Huỷ toàn bộ phiên cũ sau khi đặt lại mật khẩu
    await run('DELETE FROM sessions WHERE user_id = ?', row.id);
  });
  return { ok: true as const };
}

export async function updateProfile(userId: number, input: z.infer<typeof profileSchema>): Promise<PublicUser> {
  const { name } = profileSchema.parse(input);
  await run('UPDATE users SET name = ? WHERE id = ?', name, userId);
  return (await get<PublicUser>('SELECT id, email, name, role FROM users WHERE id = ?', userId))!;
}

/** Đổi mật khẩu và đăng xuất mọi phiên khác; phiên đang dùng (currentToken) được giữ lại */
export async function changePassword(userId: number, input: z.infer<typeof passwordSchema>, currentToken?: string) {
  const { currentPassword, newPassword } = passwordSchema.parse(input);
  const row = await get<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', userId);
  // 400 chứ không phải 401: phiên đăng nhập vẫn hợp lệ, chỉ là nhập sai
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  }
  const hash = await hashPassword(newPassword);
  await tx(async () => {
    await run('UPDATE users SET password_hash = ? WHERE id = ?', hash, userId);
    await run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', userId, currentToken ? sha256(currentToken) : '');
  });
}

// ---------- Phiên đăng nhập ----------

const SESSION_DAYS = 30;
const SESSION_SHORT_MS = 12 * 3600_000;
const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export async function createSession(userId: number, remember = true): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttlMs = remember ? SESSION_DAYS * 86400_000 : SESSION_SHORT_MS;
  const expires = new Date(Date.now() + ttlMs).toISOString();
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha256(token), userId, expires);
  return token;
}

export async function userFromToken(token: string | undefined): Promise<PublicUser | undefined> {
  if (!token) return undefined;
  return get<PublicUser>(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    sha256(token),
    new Date().toISOString(),
  );
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (token) await run('DELETE FROM sessions WHERE token_hash = ?', sha256(token));
}

export const SESSION_MAX_AGE = SESSION_DAYS * 86400;
