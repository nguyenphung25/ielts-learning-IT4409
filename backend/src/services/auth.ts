import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import { get, run, tx } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';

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

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'user';
}

export function authStatus() {
  const allow = get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
  const count = get<{ n: number }>('SELECT COUNT(*) AS n FROM users')!.n;
  return {
    hasUsers: count > 0,
    registrationOpen: count === 0 || allow?.value === 'true',
  };
}

/**
 * Đảm bảo luôn có 1 tài khoản quản trị riêng khi khởi động server thật.
 * Có thể cấu hình qua ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME trong môi trường / .env.
 */
export async function ensureDefaultAdmin() {
  const email = (process.env.ADMIN_EMAIL ?? 'admin@ieltslearn.local').trim().toLowerCase();
  const name = (process.env.ADMIN_NAME ?? 'Quản trị viên').trim() || 'Quản trị viên';
  const password = process.env.ADMIN_PASSWORD ?? 'Admin@123456';
  const hasAdmin = get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'")!.n > 0;
  if (hasAdmin) return { created: false, email };
  const existing = get<{ id: number }>('SELECT id FROM users WHERE email = ?', email);
  if (existing) {
    run("UPDATE users SET role = 'admin' WHERE id = ?", existing.id);
    return { created: false, email };
  }
  const hash = await hashPassword(password);
  run("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'admin')", email, name, hash);
  return { created: true, email };
}

export async function register(input: z.infer<typeof registerSchema>): Promise<PublicUser> {
  const hash = await hashPassword(input.password);
  return tx(() => {
    const allow = get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
    const count = get<{ n: number }>('SELECT COUNT(*) AS n FROM users')!.n;
    const hasAdmin = get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'")!.n > 0;
    // Khi chưa có tài khoản nào (vd. test trống), tài khoản đầu là admin; khi đã có admin riêng thì mọi tài khoản đăng ký mới là học viên
    if (count > 0 && allow?.value !== 'true') throw new HttpError(403, 'Đăng ký đang tạm đóng');
    if (get('SELECT 1 FROM users WHERE email = ?', input.email)) throw new HttpError(409, 'Email đã được dùng');
    const role = count === 0 && !hasAdmin ? 'admin' : 'user';
    const r = run('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)', input.email, input.name, hash, role);
    return { id: Number(r.lastInsertRowid), email: input.email, name: input.name, role };
  });
}

export async function login(input: z.infer<typeof loginSchema>): Promise<PublicUser> {
  const row = get<PublicUser & { password_hash: string }>('SELECT * FROM users WHERE email = ?', input.email);
  // Cùng một thông báo cho "sai email" và "sai mật khẩu" → không cho dò email có tồn tại
  if (!row || !(await verifyPassword(input.password, row.password_hash))) {
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export function updateProfile(userId: number, input: z.infer<typeof profileSchema>): PublicUser {
  const { name } = profileSchema.parse(input);
  run('UPDATE users SET name = ? WHERE id = ?', name, userId);
  return get<PublicUser>('SELECT id, email, name, role FROM users WHERE id = ?', userId)!;
}

/** Đổi mật khẩu và đăng xuất mọi phiên khác; phiên đang dùng (currentToken) được giữ lại */
export async function changePassword(userId: number, input: z.infer<typeof passwordSchema>, currentToken?: string) {
  const { currentPassword, newPassword } = passwordSchema.parse(input);
  const row = get<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', userId);
  // 400 chứ không phải 401: phiên đăng nhập vẫn hợp lệ, chỉ là nhập sai
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  }
  const hash = await hashPassword(newPassword);
  tx(() => {
    run('UPDATE users SET password_hash = ? WHERE id = ?', hash, userId);
    run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', userId, currentToken ? sha256(currentToken) : '');
  });
}

// ---------- Phiên đăng nhập ----------

const SESSION_DAYS = 30;
const SESSION_SHORT_MS = 12 * 3600_000;
const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export function createSession(userId: number, remember = true): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttlMs = remember ? SESSION_DAYS * 86400_000 : SESSION_SHORT_MS;
  const expires = new Date(Date.now() + ttlMs).toISOString();
  run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha256(token), userId, expires);
  return token;
}

export function userFromToken(token: string | undefined): PublicUser | undefined {
  if (!token) return undefined;
  return get<PublicUser>(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    sha256(token),
    new Date().toISOString(),
  );
}

export function deleteSession(token: string | undefined) {
  if (token) run('DELETE FROM sessions WHERE token_hash = ?', sha256(token));
}

export const SESSION_MAX_AGE = SESSION_DAYS * 86400;
