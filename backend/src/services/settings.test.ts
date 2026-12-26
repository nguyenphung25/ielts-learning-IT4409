import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';
const { getUserSettings, updateUserSettings } = await import('./settings.ts');
const auth = await import('./auth.ts');
const { run } = await import('../db/index.ts');
const { migrate } = await import('../db/migrate.ts');

migrate();
const a = await auth.register({ name: 'A', email: 'a@example.org', password: 'mat-khau-cu' });
const b = await auth.register({ name: 'B', email: 'b@example.org', password: 'mat-khau-cu' });
const defaults = { dailyGoal: 50, newPerDay: 10, ttsRate: 1, autoPause: false };

test('mặc định, cập nhật từng phần và tách biệt giữa người dùng', () => {
  assert.deepEqual(getUserSettings(a.id), defaults);
  updateUserSettings(a.id, { dailyGoal: 120, autoPause: true });
  const expected = { dailyGoal: 120, newPerDay: 10, ttsRate: 0.75, autoPause: true };
  assert.deepEqual(updateUserSettings(a.id, { ttsRate: 0.75 }), expected);
  assert.deepEqual(getUserSettings(a.id), expected);
  assert.deepEqual(getUserSettings(b.id), defaults);
});

test('giá trị ngoài khoảng bị từ chối', () => {
  for (const patch of [{ dailyGoal: 9 }, { dailyGoal: 501 }, { newPerDay: 0 }, { newPerDay: 101 }, { ttsRate: 1.6 }]) {
    assert.throws(() => updateUserSettings(b.id, patch));
  }
  assert.deepEqual(getUserSettings(b.id), defaults);
});

test('đổi tên chỉ ảnh hưởng chính mình', () => {
  assert.equal(auth.updateProfile(a.id, { name: '  An  ' }).name, 'An');
  assert.throws(() => auth.updateProfile(a.id, { name: ' ' }));
  assert.equal(auth.updateProfile(b.id, { name: 'B' }).name, 'B');
});

test('đổi mật khẩu: kiểm tra mật khẩu cũ và đăng xuất phiên khác', async () => {
  run('DELETE FROM sessions');
  const current = auth.createSession(a.id);
  const stale = auth.createSession(a.id);
  const other = auth.createSession(b.id);
  await assert.rejects(
    auth.changePassword(a.id, { currentPassword: 'sai', newPassword: 'mat-khau-moi' }, current), { status: 400 });
  assert.ok(auth.userFromToken(stale));
  await auth.changePassword(a.id, { currentPassword: 'mat-khau-cu', newPassword: 'mat-khau-moi' }, current);
  assert.ok(auth.userFromToken(current));
  assert.equal(auth.userFromToken(stale), undefined);
  assert.ok(auth.userFromToken(other));
  await assert.rejects(auth.login({ email: a.email, password: 'mat-khau-cu' }), { status: 401 });
  assert.equal((await auth.login({ email: a.email, password: 'mat-khau-moi' })).id, a.id);
});
