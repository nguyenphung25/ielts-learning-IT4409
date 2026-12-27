import assert from 'node:assert/strict';
import { after, test } from 'node:test';

process.env.DB_PATH = ':memory:';
const { getUserSettings, updateUserSettings } = await import('./settings.ts');
const auth = await import('./auth.ts');
const { closeDb, run } = await import('../db/index.ts');
const { migrate } = await import('../db/migrate.ts');

await migrate();
after(async () => {
  await closeDb();
});
const a = await auth.register({ name: 'A', email: 'a@example.org', password: 'mat-khau-cu' });
const b = await auth.register({ name: 'B', email: 'b@example.org', password: 'mat-khau-cu' });
const defaults = { dailyGoal: 50, newPerDay: 10, ttsRate: 1, autoPause: false };

test('mặc định, cập nhật từng phần và tách biệt giữa người dùng', async () => {
  assert.deepEqual(await getUserSettings(a.id), defaults);
  await updateUserSettings(a.id, { dailyGoal: 120, autoPause: true });
  const expected = { dailyGoal: 120, newPerDay: 10, ttsRate: 0.75, autoPause: true };
  assert.deepEqual(await updateUserSettings(a.id, { ttsRate: 0.75 }), expected);
  assert.deepEqual(await getUserSettings(a.id), expected);
  assert.deepEqual(await getUserSettings(b.id), defaults);
});

test('giá trị ngoài khoảng bị từ chối', async () => {
  for (const patch of [{ dailyGoal: 9 }, { dailyGoal: 501 }, { newPerDay: 0 }, { newPerDay: 101 }, { ttsRate: 1.6 }]) {
    await assert.rejects(() => updateUserSettings(b.id, patch));
  }
  assert.deepEqual(await getUserSettings(b.id), defaults);
});

test('đổi tên chỉ ảnh hưởng chính mình', async () => {
  assert.equal((await auth.updateProfile(a.id, { name: '  An  ' })).name, 'An');
  await assert.rejects(() => auth.updateProfile(a.id, { name: ' ' }));
  assert.equal((await auth.updateProfile(b.id, { name: 'B' })).name, 'B');
});

test('đổi mật khẩu: kiểm tra mật khẩu cũ và đăng xuất phiên khác', async () => {
  await run('DELETE FROM sessions');
  const current = await auth.createSession(a.id);
  const stale = await auth.createSession(a.id);
  const other = await auth.createSession(b.id);
  await assert.rejects(
    auth.changePassword(a.id, { currentPassword: 'sai', newPassword: 'mat-khau-moi' }, current), { status: 400 });
  assert.ok(await auth.userFromToken(stale));
  await auth.changePassword(a.id, { currentPassword: 'mat-khau-cu', newPassword: 'mat-khau-moi' }, current);
  assert.ok(await auth.userFromToken(current));
  assert.equal(await auth.userFromToken(stale), undefined);
  assert.ok(await auth.userFromToken(other));
  await assert.rejects(auth.login({ email: a.email, password: 'mat-khau-cu' }), { status: 401 });
  assert.equal((await auth.login({ email: a.email, password: 'mat-khau-moi' })).id, a.id);
});
