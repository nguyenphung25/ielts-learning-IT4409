import { after, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
delete process.env.VAPID_PUBLIC_KEY;
delete process.env.VAPID_PRIVATE_KEY;
const { migrate } = await import('../db/migrate.ts');
const { closeDb, get, run } = await import('../db/index.ts');
const push = await import('./push.ts');
await migrate();
after(async () => {
  await closeDb();
});
for (const id of [1, 2]) {
  await run('INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)', id, `u${id}@example.org`, `U${id}`, 'x');
}

const sub = (name: string) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
  keys: { p256dh: 'p'.repeat(40), auth: 'a'.repeat(16) },
});

test('chỉ nhận endpoint HTTPS công khai', async () => {
  assert.equal(push.isPublicPushEndpoint(sub('a').endpoint), true);
  assert.equal(push.isPublicPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x'), true);
  for (const bad of [
    'http://fcm.googleapis.com/x', 'https://localhost/x', 'https://localhost./x', 'https://127.0.0.1/x',
    'https://2130706433/x', 'https://[::1]/x', 'https://router.local/x', 'https://u:p@fcm.googleapis.com/x', 'không phải url',
  ]) assert.equal(push.isPublicPushEndpoint(bad), false, bad);
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '::1', 'fd00::1', '::ffff:10.0.0.1']) {
    assert.equal(push.isPrivateAddress(ip), true, ip);
  }
  assert.equal(push.isPrivateAddress('142.250.1.1'), false);
  await assert.rejects(() => push.subscribe(1, { ...sub('x'), endpoint: 'https://10.0.0.1/x' }));
});

test('khoá VAPID được tạo một lần và lưu lại', async () => {
  const first = await push.getVapid();
  assert.deepEqual(await push.getVapid(), first);
  assert.deepEqual(JSON.parse((await get<{ value: string }>("SELECT value FROM app_kv WHERE key = 'vapid'"))!.value), first);
});

test('đăng ký, huỷ đăng ký và cô lập giữa người dùng', async () => {
  assert.deepEqual(await push.subscribe(1, sub('a')), { subscriptions: 1 });
  await push.subscribe(1, sub('a'));
  assert.deepEqual(await push.pushStatus(1), { subscriptions: 1 });
  await push.subscribe(2, sub('b'));

  await push.unsubscribe(2, sub('a').endpoint);
  assert.deepEqual(await push.pushStatus(1), { subscriptions: 1 });
  await push.unsubscribe(1, sub('a').endpoint);
  assert.deepEqual(await push.pushStatus(1), { subscriptions: 0 });
  assert.deepEqual(await push.pushStatus(2), { subscriptions: 1 });
  await assert.rejects(push.sendTestPush(1), /Chưa có thiết bị/);
});
