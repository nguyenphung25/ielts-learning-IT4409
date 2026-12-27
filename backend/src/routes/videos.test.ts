import { after, test } from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { createApp } = await import('../app.ts');
const { closeDb, get, run } = await import('../db/index.ts');
const server = (await createApp()).listen(0, '127.0.0.1');
await once(server, 'listening');
after(async () => { server.close(); await closeDb(); });
const address = server.address();
assert.ok(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}/api`;

const reg = await fetch(base + '/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Video', email: 'video@example.org', password: 'hoc-ielts' }),
});
const cookie = reg.headers.get('set-cookie')!.split(';')[0];

const reg2 = await fetch(base + '/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Other', email: 'other@example.org', password: 'hoc-ielts' }),
});
const other = reg2.headers.get('set-cookie')!.split(';')[0];

function call(path: string, body?: object, method = body ? 'POST' : 'GET', as = cookie) {
  return fetch(base + path, {
    method,
    headers: { cookie: as, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
}

const ids = async (query = '', as = cookie) =>
  (await (await call(`/videos/history${query}`, undefined, 'GET', as)).json()).items.map((x: { id: string }) => x.id);

const ID = 'arj7oStGLkU';
// Nạp sẵn video + phụ đề vào cache để không gọi YouTube khi chạy test
await run("INSERT INTO videos (id, title, channel, thumbnail, duration_sec) VALUES (?, 'Procrastinator', 'TED', '', 844)", ID);
await run(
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
  const row = (await get<{ watch_seconds: number; last_position: number }>(
    'SELECT watch_seconds, last_position FROM watch_history WHERE video_id = ?', ID,
  ))!;
  assert.ok(row.watch_seconds < 70, `watch_seconds = ${row.watch_seconds}`);
  assert.equal(row.last_position, 120);

  // Giả lập lần gửi trước cách đây 2 phút → được cộng đủ 60 giây
  await run("UPDATE watch_history SET last_watched_at = to_char((CURRENT_TIMESTAMP - INTERVAL '120 seconds') AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')");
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

test('lưu video: không lọt vào lịch sử, không ảnh hưởng XP, riêng từng người', async () => {
  const NEW = 'dQw4w9WgXcQ';
  assert.equal((await call(`/videos/${NEW}/saved`, { saved: true, title: 'Bài mới' }, 'PUT', other)).status, 200);
  assert.deepEqual(await ids('?saved=1', other), [NEW]);
  assert.deepEqual(await ids('', other), []);
  assert.deepEqual(await ids('?saved=1'), []);
  // Lưu trước rồi mới xem vẫn được cộng đủ thời gian
  assert.deepEqual(await (await call(`/videos/${NEW}/progress`, { position: 60, seconds: 60 }, 'POST', other)).json(), { xp: 1 });
  assert.deepEqual(await ids('', other), [NEW]);

  // Không ghi đè tên video đã có
  await call(`/videos/${ID}/saved`, { saved: true, title: 'Tên giả' }, 'PUT', other);
  assert.equal((await get<{ title: string }>('SELECT title FROM videos WHERE id = ?', ID))!.title, 'Procrastinator');
  assert.equal((await (await call(`/videos/${ID}`, undefined, 'GET', other)).json()).saved, true);
  assert.equal((await (await call(`/videos/${ID}`)).json()).saved, false);
  await call(`/videos/${ID}/saved`, { saved: false }, 'PUT', other);
  assert.deepEqual(await ids('?saved=1', other), [NEW]);
});

test('xoá khỏi lịch sử: vẫn giữ video đã lưu và không cày lại được XP', async () => {
  await call(`/videos/${ID}/saved`, { saved: true }, 'PUT');
  assert.equal((await call(`/videos/${ID}/history`, undefined, 'DELETE')).status, 204);
  assert.deepEqual(await ids(), []);
  assert.deepEqual(await ids('?saved=1'), [ID]);
  assert.deepEqual(await (await call(`/videos/${ID}/progress`, { position: 5, seconds: 60 })).json(), { xp: 0 });
  assert.deepEqual(await ids(), [ID]);
});

test('ghi chú: thêm, xem theo thời gian, xoá; người khác không thấy', async () => {
  const path = `/videos/${ID}/notes`;
  assert.equal((await call(path, { timeSec: 5, content: '   ' })).status, 400);
  const late = await call(path, { timeSec: 90, content: 'sau' });
  assert.equal(late.status, 201);
  await call(path, { timeSec: 12.5, content: 'trước' });
  const { items } = await (await call(path)).json();
  assert.deepEqual(items.map((n: { content: string }) => n.content), ['trước', 'sau']);

  assert.deepEqual((await (await call(path, undefined, 'GET', other)).json()).items, []);
  assert.equal((await call(`${path}/${items[0].id}`, undefined, 'DELETE', other)).status, 404);
  assert.equal((await call(`${path}/${items[0].id}`, undefined, 'DELETE')).status, 204);
  assert.equal((await (await call(path)).json()).items.length, 1);
});

test('tải phụ đề lên cho video chưa có phụ đề', async () => {
  const NEW = 'abcdefgh123';
  assert.equal((await call(`/videos/${NEW}/transcript`, { content: 'rác' })).status, 400);
  assert.equal(await get('SELECT 1 FROM videos WHERE id = ?', NEW), undefined);

  const res = await call(`/videos/${NEW}/transcript`, { content: 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello world.' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).sentences[0].text, 'Hello world.');
  assert.equal((await (await call(`/videos/${NEW}`)).json()).sentences.length, 1);
  assert.equal((await get<{ source: string }>('SELECT source FROM transcripts WHERE video_id = ?', NEW))!.source, 'upload');
});

test('kênh gợi ý: danh sách, chặn id sai và kênh lạ', async () => {
  const res = await call('/videos/channels');
  assert.equal(res.status, 200);
  const { items } = await res.json();
  assert.ok(items.length >= 6);
  assert.ok(items.every((c: { id: string }) => /^UC[\w-]{22}$/.test(c.id)));
  assert.equal((await call('/videos/channels/abc')).status, 400);
  assert.equal((await call(`/videos/channels/UC${'x'.repeat(22)}`)).status, 404);
});
