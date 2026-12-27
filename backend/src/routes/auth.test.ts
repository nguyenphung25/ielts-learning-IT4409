import { after, beforeEach, test } from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { createApp } = await import('../app.ts');
const { all, closeDb, get, run } = await import('../db/index.ts');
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

function request(path: string, cookie = '', body?: object, method = body ? 'POST' : 'GET') {
  return fetch(base + path, {
    method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}

const account = { name: 'An', email: 'An@example.org', password: 'hoc-ielts' };

test('API công khai và các tuyến cần đăng nhập', async () => {
  assert.equal((await request('/health')).status, 200);
  for (const path of ['/auth/me', '/home', '/admin/users']) {
    assert.equal((await request(path)).status, 401);
  }
  assert.equal((await request('/auth/register', '', { ...account, password: '123' })).status, 400);
});

test('đăng ký, phiên HttpOnly, đăng xuất và đăng nhập lại', async () => {
  const res = await request('/auth/register', '', account);
  assert.equal(res.status, 201);
  const cookie = res.headers.get('set-cookie')!;
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  const sid = cookie.split(';')[0];
  assert.match(sid, /^sid=.+/);
  assert.notEqual((await get<{ token_hash: string }>('SELECT token_hash FROM sessions'))?.token_hash, sid.slice(4));
  const profile = { user: { id: 1, name: 'An', email: 'an@example.org', role: 'admin' } };
  assert.deepEqual(await res.json(), profile);
  assert.deepEqual(await (await request('/auth/me', sid)).json(), profile);
  assert.equal((await request('/auth/register', '', { ...account, email: 'an@example.org' })).status, 409);
  assert.equal((await request('/auth/logout', sid, {})).status, 200);
  assert.equal((await request('/auth/me', sid)).status, 401);
  assert.equal((await request('/auth/login', '', { ...account, password: 'sai' })).status, 401);
  const login = await request('/auth/login', '', account);
  assert.deepEqual(await login.json(), profile);
  await run("UPDATE sessions SET expires_at = '2000-01-01'");
  assert.equal((await request('/auth/me', login.headers.get('set-cookie')!.split(';')[0])).status, 401);
});

test('chỉ quản trị viên được đổi quyền và đóng đăng ký', async () => {
  const admin = await request('/auth/register', '', account);
  const sid = admin.headers.get('set-cookie')!.split(';')[0];
  const second = await request('/auth/register', '', { ...account, email: 'b@example.org', role: 'admin' });
  const other = second.headers.get('set-cookie')!.split(';')[0];
  assert.equal((await second.json()).user.role, 'user');
  assert.equal((await request('/admin/users', other)).status, 403);
  assert.equal((await request('/admin/users/1', sid, { role: 'user' }, 'PATCH')).status, 400);
  assert.equal((await request('/admin/users/42', sid, { role: 'user' }, 'PATCH')).status, 404);
  assert.equal((await request('/admin/users/2', sid, { role: 'admin' }, 'PATCH')).status, 200);
  const users = await request('/admin/users', other);
  assert.equal(users.status, 200);
  assert.equal('password_hash' in (await users.json())[0], false);
  await request('/admin/settings', sid, { allowRegistration: false }, 'PUT');
  assert.equal((await (await request('/admin/settings', sid)).json()).allowRegistration, false);
  assert.equal((await request('/auth/register', '', { ...account, email: 'c@example.org' })).status, 403);
  assert.equal((await request('/auth/login', '', account)).status, 200);
});

test('quản trị viên xoá tài khoản kèm dữ liệu, không tự xoá được mình', async () => {
  const admin = await request('/auth/register', '', account);
  const sid = admin.headers.get('set-cookie')!.split(';')[0];
  const second = await request('/auth/register', '', { ...account, email: 'b@example.org' });
  const other = second.headers.get('set-cookie')!.split(';')[0];
  await run("INSERT INTO words (user_id, word) VALUES (1, 'keep'), (2, 'gone')");
  await run("INSERT INTO push_log (user_id, day) VALUES (1, '2026-01-01'), (2, '2026-01-01')");

  assert.equal((await request('/admin/users/1', other, undefined, 'DELETE')).status, 403);
  assert.equal((await request('/admin/users/1', sid, undefined, 'DELETE')).status, 400);
  assert.equal((await request('/admin/users/42', sid, undefined, 'DELETE')).status, 404);
  assert.equal((await request('/admin/users/abc', sid, undefined, 'DELETE')).status, 400);
  assert.equal((await get<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n, 2);

  assert.equal((await request('/admin/users/2', sid, undefined, 'DELETE')).status, 200);
  assert.equal((await request('/auth/me', other)).status, 401);
  assert.equal((await request('/auth/me', sid)).status, 200);
  for (const table of ['words', 'push_log']) {
    const rows = await all<{ user_id: number }>(`SELECT user_id FROM ${table}`);
    assert.deepEqual(rows.map((r) => r.user_id), [1]);
  }
  assert.equal((await request('/auth/register', '', { ...account, email: 'b@example.org' })).status, 201);
});
