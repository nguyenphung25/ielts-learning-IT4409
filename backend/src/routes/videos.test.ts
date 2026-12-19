import { after, test } from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { createApp } = await import('../app.ts');
const { get, run } = await import('../db/index.ts');
const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
after(() => { server.close(); });
const address = server.address();
assert.ok(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}/api`;

const reg = await fetch(base + '/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Video', email: 'video@example.org', password: 'hoc-ielts' }),
});
const cookie = reg.headers.get('set-cookie')!.split(';')[0];

function call(path: string, body?: object) {
  return fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
}

const ID = 'arj7oStGLkU';
// Nạp sẵn video + phụ đề vào cache để không gọi YouTube khi chạy test
run("INSERT INTO videos (id, title, channel, thumbnail, duration_sec) VALUES (?, 'Procrastinator', 'TED', '', 844)", ID);
run(
  "INSERT INTO transcripts (video_id, lang, kind, sentences) VALUES (?, 'en', 'manual', ?)",
  ID, JSON.stringify([{ i: 0, start: 12.6, end: 19.4, text: 'So in college, I was a government major.' }]),
);

test('cần đăng nhập, id sai bị chặn', async () => {
  assert.equal((await fetch(`${base}/videos/${ID}`)).status, 401);
  const bad = await call('/videos/abc');
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'ID video không hợp lệ');
});

test('lấy video và phụ đề từ cache', async () => {
  const res = await call(`/videos/${ID}`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.video.title, 'Procrastinator');
  assert.equal(body.video.durationSec, 844);
  assert.equal(body.kind, 'manual');
  assert.equal(body.sentences.length, 1);
});

test('tiến độ: chặn số giây lớn, không cộng quá thời gian thực', async () => {
  assert.equal((await call(`/videos/${ID}/progress`, { position: 10, seconds: 600 })).status, 400);

  // Lần đầu tiên: nhận tối đa 60 giây → đủ 1 phút → 1 XP
  assert.deepEqual(await (await call(`/videos/${ID}/progress`, { position: 60, seconds: 60 })).json(), { xp: 1 });
  // Gửi tiếp ngay lập tức: mới trôi qua ~0 giây nên chỉ được cộng vài giây, không thêm XP
  assert.deepEqual(await (await call(`/videos/${ID}/progress`, { position: 120, seconds: 60 })).json(), { xp: 0 });
  const row = get<{ watch_seconds: number; last_position: number }>(
    'SELECT watch_seconds, last_position FROM watch_history WHERE video_id = ?', ID,
  )!;
  assert.ok(row.watch_seconds < 70, `watch_seconds = ${row.watch_seconds}`);
  assert.equal(row.last_position, 120);

  // Giả lập lần gửi trước cách đây 2 phút → được cộng đủ 60 giây
  run("UPDATE watch_history SET last_watched_at = datetime('now', '-120 seconds')");
  assert.deepEqual(await (await call(`/videos/${ID}/progress`, { position: 180, seconds: 60 })).json(), { xp: 1 });
});

test('lịch sử xem: mới xem trước, có vị trí đang dừng', async () => {
  const res = await call('/videos/history');
  assert.equal(res.status, 200);
  const { items } = await res.json();
  assert.equal(items.length, 1);
  assert.equal(items[0].id, ID);
  assert.equal(items[0].lastPosition, 180);
});
