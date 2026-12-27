import { after, beforeEach, test } from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
process.env.REQUIRE_EMAIL_VERIFICATION = 'true';

const { createApp } = await import('../app.ts');
const { closeDb, run } = await import('../db/index.ts');
const server = (await createApp()).listen(0, '127.0.0.1');
await once(server, 'listening');
after(async () => {
  server.close();
  await closeDb();
});

beforeEach(async () => {
  await run('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
  await run("UPDATE settings SET value = 'true' WHERE key = 'allow_registration'");
});

const address = server.address();
assert.ok(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}/api`;

function call(path: string, body?: object, cookie = '') {
  return fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

test('đăng ký cần xác thực OTP 6 số, chặn đăng nhập trước khi xác thực và chống spam gửi lại', async () => {
  const reg = await call('/auth/register', { name: 'Mai', email: 'mai@example.org', password: 'password123' });
  assert.equal(reg.status, 201);
  assert.equal(reg.headers.get('set-cookie'), null);
  const body = await reg.json();
  assert.equal(body.needsVerification, true);
  assert.equal(body.email, 'mai@example.org');
  assert.match(body.devCode, /^\d{6}$/);

  // Đăng ký lại trong vòng 60s vẫn mở màn nhập OTP với mã cũ (không kẹt 429, không ghi đè mật khẩu)
  const regAgain = await call('/auth/register', { name: 'Mai 2', email: 'mai@example.org', password: 'hacked-password' });
  assert.equal(regAgain.status, 201);
  const againBody = await regAgain.json();
  assert.equal(againBody.needsVerification, true);
  assert.equal(againBody.alreadySent, true);
  assert.ok(againBody.waitSec > 0);

  // Đăng nhập trước khi xác thực bị chặn 403 EMAIL_NOT_VERIFIED (mật khẩu gốc vẫn giữ nguyên)
  const earlyLogin = await call('/auth/login', { email: 'mai@example.org', password: 'password123' });
  assert.equal(earlyLogin.status, 403);
  assert.equal((await earlyLogin.json()).code, 'EMAIL_NOT_VERIFIED');

  // Gửi lại ngay lập tức bị chặn cooldown 60s (429)
  const spam = await call('/auth/resend-verification', { email: 'mai@example.org' });
  assert.equal(spam.status, 429);

  // Nhập sai mã OTP bị từ chối 400
  const wrong = await call('/auth/verify-email', { email: 'mai@example.org', code: '000000' === body.devCode ? '111111' : '000000' });
  assert.equal(wrong.status, 400);

  // Nhập đúng mã OTP → xác thực thành công và cấp session cookie
  const ok = await call('/auth/verify-email', { email: 'mai@example.org', code: body.devCode });
  assert.equal(ok.status, 200);
  const cookie = ok.headers.get('set-cookie')!;
  assert.match(cookie, /^sid=.+/);
  const verified = await ok.json();
  assert.equal(verified.user.email, 'mai@example.org');

  // Dùng lại mã đã dùng bị từ chối hoặc đăng nhập bình thường
  const login = await call('/auth/login', { email: 'mai@example.org', password: 'password123' });
  assert.equal(login.status, 200);
});

test('quên mật khẩu: không lộ email lạ, đổi mật khẩu huỷ phiên cũ và từ chối mã hết hạn', async () => {
  // Tạo + xác thực tài khoản
  const reg = await (await call('/auth/register', { name: 'Nam', email: 'nam@example.org', password: 'old-password' })).json();
  const ver = await call('/auth/verify-email', { email: 'nam@example.org', code: reg.devCode });
  const oldCookie = ver.headers.get('set-cookie')!.split(';')[0];
  assert.equal((await call('/auth/me', undefined, oldCookie)).status, 200);

  // Email chưa đăng ký vẫn trả 200 chung (không lộ thông tin)
  const unknown = await call('/auth/forgot-password', { email: 'nobody@example.org' });
  assert.equal(unknown.status, 200);
  assert.equal((await unknown.json()).devCode, undefined);

  // Yêu cầu mã đặt lại mật khẩu
  const forgot = await call('/auth/forgot-password', { email: 'nam@example.org' });
  assert.equal(forgot.status, 200);
  const { devCode } = await forgot.json();
  assert.match(devCode, /^\d{6}$/);

  // Gọi lại trong 60s vẫn trả 200 chung (không trả 429 làm lộ email đã đăng ký)
  const forgotAgain = await call('/auth/forgot-password', { email: 'nam@example.org' });
  assert.equal(forgotAgain.status, 200);

  // Đặt lại mật khẩu thành công → huỷ phiên cũ
  const reset = await call('/auth/reset-password', {
    email: 'nam@example.org',
    code: devCode,
    newPassword: 'new-password-99',
  });
  assert.equal(reset.status, 200);
  assert.equal((await call('/auth/me', undefined, oldCookie)).status, 401);
  assert.equal((await call('/auth/login', { email: 'nam@example.org', password: 'old-password' })).status, 401);
  assert.equal((await call('/auth/login', { email: 'nam@example.org', password: 'new-password-99' })).status, 200);

  // Kiểm tra mã hết hạn bị từ chối
  await run("UPDATE auth_otps SET created_at = to_char((CURRENT_TIMESTAMP - INTERVAL '5 minutes') AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')");
  const forgot2 = await (await call('/auth/forgot-password', { email: 'nam@example.org' })).json();
  await run("UPDATE auth_otps SET expires_at = '2000-01-01T00:00:00.000Z'");
  const expired = await call('/auth/reset-password', {
    email: 'nam@example.org',
    code: forgot2.devCode,
    newPassword: 'another-password',
  });
  assert.equal(expired.status, 400);
});
