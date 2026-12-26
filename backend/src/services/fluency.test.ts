import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';
// Không đụng tới bản ghi thật
const recordingsDir = mkdtempSync(path.join(tmpdir(), 'fluency-audio-'));
process.env.RECORDINGS_DIR = recordingsDir;

const { migrate } = await import('../db/migrate.ts');
const { db, run, get } = await import('../db/index.ts');
const { fluency } = await import('../db/migrations/fluency.ts');
const service = await import('./fluency.ts');

migrate();
// Chạy trực tiếp khi migrations/index.ts chưa nạp phần fluency
if (!get("SELECT 1 FROM sqlite_master WHERE name = 'fluency_sessions'")) {
  for (const { sql } of fluency) db.exec(sql);
}

function createUser(): number {
  return Number(run(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
    `${crypto.randomUUID()}@test.local`, 'Test', 'x',
  ).lastInsertRowid);
}

const activity = (userId: number) => ({ ...get<{ xp: number; shadow: number }>(
  'SELECT COALESCE(SUM(xp), 0) AS xp, COALESCE(SUM(shadow), 0) AS shadow FROM activity WHERE user_id = ?', userId,
)! });

const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');

test('analyzeSpeech đếm số từ, WPM làm tròn 1 chữ số và từ đệm', () => {
  const result = service.analyzeSpeech('Um, well, I like it, you know. So UH it is actually basically er ah good', 7);
  assert.equal(result.wordCount, 16);
  assert.equal(result.wpm, 137.1);
  assert.deepEqual(result.fillers, {
    um: 1, uh: 1, er: 1, ah: 1, like: 1, 'you know': 1, actually: 1, basically: 1, well: 1, so: 1,
  });
  assert.equal(result.fillerCount, 10);
});

test('analyzeSpeech xử lý chuỗi rỗng, thời lượng 0 và từ chứa từ đệm', () => {
  assert.deepEqual(service.analyzeSpeech('  ... ', 60), { wordCount: 0, wpm: 0, fillerCount: 0, fillers: {} });
  assert.equal(service.analyzeSpeech('hello there', 0).wpm, 0);
  assert.equal(service.analyzeSpeech("umbrella sofa we'll so-called likely error", 10).fillerCount, 0);
});

test('có 12 đề tài với id không trùng', () => {
  assert.equal(service.listTopics().length, 12);
  assert.equal(new Set(service.listTopics().map((t) => t.id)).size, 12);
});

test('tạo phiên theo đề có sẵn hoặc đề tự nhập', () => {
  const userId = createUser();
  const [topic] = service.listTopics();
  const standard = service.createSession(userId, { topicId: topic.id });
  const quick = service.createSession(userId, { customTitle: '  My hobby  ', mode: 'quick' });

  assert.equal(standard.topicTitle, topic.title);
  assert.deepEqual(standard.targets, [240, 180, 120]);
  assert.equal(quick.topicId, 'custom');
  assert.equal(quick.topicTitle, 'My hobby');
  assert.deepEqual(quick.targets, [120, 90, 60]);
  assert.throws(() => service.createSession(userId, { topicId: 'khong-co' }), { status: 400 });
  assert.throws(() => service.createSession(userId, { customTitle: '   ' }), { status: 400 });
});

test('mỗi vòng chỉ được XP một lần và WPM tăng dần được ghi nhận', () => {
  const userId = createUser();
  const session = service.createSession(userId, { customTitle: 'Topic', mode: 'quick' });
  const first = { roundNo: 1 as const, targetSec: 120, durationSec: 60, transcript: words(80) };

  assert.equal(service.saveRound(userId, session.id, first).xp, 5);
  const again = service.saveRound(userId, session.id, { ...first, transcript: words(90) });
  assert.equal(again.xp, 0);
  assert.equal(again.round.wpm, 90);
  assert.deepEqual(activity(userId), { xp: 5, shadow: 1 });

  service.saveRound(userId, session.id, { roundNo: 2, targetSec: 90, durationSec: 60, transcript: words(100) });
  assert.equal(service.listSessions(userId)[0].wpmDelta, null);
  service.saveRound(userId, session.id, { roundNo: 3, targetSec: 60, durationSec: 60, transcript: words(120) });

  const [saved] = service.listSessions(userId);
  assert.deepEqual(saved.rounds.map((r) => r.wpm), [90, 100, 120]);
  assert.equal(saved.wpmDelta, 30);
  assert.deepEqual(activity(userId), { xp: 15, shadow: 3 });
});

test('thời gian mục tiêu sai bị từ chối và không cộng XP', () => {
  const userId = createUser();
  const session = service.createSession(userId, { customTitle: 'Topic' });
  assert.throws(
    () => service.saveRound(userId, session.id, { roundNo: 1, targetSec: 60, durationSec: 10, transcript: 'hi' }),
    { status: 400 },
  );
  assert.equal(activity(userId).xp, 0);
});

test('người dùng không xem, ghi hay xoá được phiên của người khác', () => {
  const owner = createUser();
  const other = createUser();
  const session = service.createSession(owner, { customTitle: 'Private' });
  const round = { roundNo: 1 as const, targetSec: 240, durationSec: 30, transcript: 'hello' };
  service.saveRound(owner, session.id, round);

  assert.deepEqual(service.listSessions(other), []);
  assert.throws(() => service.saveRound(other, session.id, round), { status: 404 });
  assert.throws(() => service.deleteSession(other, session.id), { status: 404 });
  assert.equal(activity(other).xp, 0);

  service.deleteSession(owner, session.id);
  assert.deepEqual(service.listSessions(owner), []);
  assert.equal(get('SELECT 1 FROM fluency_rounds WHERE session_id = ?', session.id), undefined);
});

test('lịch sử chỉ trả 20 phiên gần nhất', () => {
  const userId = createUser();
  let lastId = 0;
  for (let i = 0; i < 21; i++) lastId = service.createSession(userId, { customTitle: `T${i}` }).id;
  const sessions = service.listSessions(userId);
  assert.equal(sessions.length, 20);
  assert.equal(sessions[0].id, lastId);
});

test('ghi âm chỉ chủ phiên xem được, nói lại hoặc xoá phiên thì xoá tệp', (t) => {
  t.after(() => rmSync(recordingsDir, { recursive: true, force: true }));
  const owner = createUser();
  const other = createUser();
  const session = service.createSession(owner, { customTitle: 'Audio' });
  const input = { roundNo: 1 as const, targetSec: 240, durationSec: 30, transcript: 'hello' };
  const { round } = service.saveRound(owner, session.id, input);
  assert.equal(round.hasAudio, false);
  assert.throws(() => service.findAudio(owner, round.id), { status: 404 });

  assert.throws(() => service.saveAudio(other, round.id, 'audio/webm', Buffer.from('x')), { status: 404 });
  assert.throws(() => service.saveAudio(owner, round.id, 'audio/evil', Buffer.from('x')), { status: 415 });
  assert.throws(() => service.saveAudio(owner, round.id, 'audio/webm', Buffer.alloc(0)), { status: 400 });
  service.saveAudio(owner, round.id, 'audio/webm;codecs=opus', Buffer.from('abc'));
  assert.deepEqual(readdirSync(recordingsDir), [`round-${round.id}.webm`]);
  assert.equal(service.findAudio(owner, round.id).type, 'audio/webm');
  assert.equal(service.listSessions(owner)[0].rounds[0].hasAudio, true);
  assert.throws(() => service.findAudio(other, round.id), { status: 404 });

  service.saveRound(owner, session.id, input);
  assert.deepEqual(readdirSync(recordingsDir), []);
  service.saveAudio(owner, round.id, 'audio/mp4', Buffer.from('abc'));
  service.deleteSession(owner, session.id);
  assert.deepEqual(readdirSync(recordingsDir), []);
});
