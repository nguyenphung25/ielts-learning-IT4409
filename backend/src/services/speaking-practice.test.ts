import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run, get } = await import('../db/index.ts');
const {
  createSpeakingSession, matchTarget, recordSpeakingAttempt, speakingStats,
} = await import('./speaking-practice.ts');

migrate();

function createUser(): number {
  return Number(run(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
    `${crypto.randomUUID()}@test.local`, 'Test', 'x',
  ).lastInsertRowid);
}

const addWord = (userId: number, word: string) =>
  run('INSERT INTO words (user_id, word, meaning_vi) VALUES (?, ?, ?)', userId, word, 'nghĩa');

test('khớp theo ranh giới từ và chấp nhận biến thể', () => {
  assert.equal(matchTarget('study', 'She studies every day').matched, true);
  assert.equal(matchTarget('stop', 'it stopped.').matched, true);
  assert.equal(matchTarget('make a decision', 'He made a decision').matched, true);
  assert.equal(matchTarget('so ... that', 'It was so cold that I left').matched, true);
  assert.equal(matchTarget('art', 'I will start now').matched, false);
  assert.deepEqual(matchTarget('take part in', 'take part'), { matched: false, score: 0.67 });
});

test('phiên luyện lấy từ sổ, sổ trống thì dùng từ chủ đề chung', () => {
  const userId = createUser();
  const empty = createSpeakingSession(userId, { count: 3 });
  assert.equal(empty.fallback, true);
  assert.equal(empty.source, 'topic');
  assert.equal(empty.items.length, 3);

  addWord(userId, 'resilient');
  const session = createSpeakingSession(userId);
  assert.equal(session.fallback, false);
  assert.deepEqual(session.items.map((item) => item.targetText), ['resilient']);
  assert.throws(() => createSpeakingSession(userId, { source: 'topic', topicSlug: 'khong-co' }), { status: 404 });
});

test('ghi lượt nói, cộng XP một lần mỗi ngày và cách ly tài khoản', () => {
  const userId = createUser();
  addWord(userId, 'thrive');
  const input = { targetType: 'word' as const, targetText: 'thrive', spoken: 'Plants thrive here' };

  assert.throws(() => recordSpeakingAttempt(createUser(), input), { status: 404 });
  assert.equal(recordSpeakingAttempt(userId, input).xp, 3);
  assert.equal(recordSpeakingAttempt(userId, input).xp, 0);
  assert.equal(recordSpeakingAttempt(userId, { ...input, spoken: 'nothing' }).matched, false);
  assert.equal(get<{ n: number }>('SELECT SUM(xp) AS n FROM activity WHERE user_id = ?', userId)?.n, 3);

  const stats = speakingStats(userId);
  assert.equal(stats.total, 3);
  assert.equal(stats.matched, 2);
  assert.equal(stats.accuracy, 67);
  assert.equal(stats.recent[0].matched, false);
  assert.equal(speakingStats(createUser()).total, 0);
});
