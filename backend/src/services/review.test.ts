import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run, get } = await import('../db/index.ts');
const { grade, countDue, dueCards, formatInterval, markKnown, NEW_PER_DAY } = await import('./review.ts');
const { localDay } = await import('../lib/time.ts');

migrate();

function createUser(): number {
  return Number(run(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
    `${crypto.randomUUID()}@test.local`,
    'Test',
    'x',
  ).lastInsertRowid);
}

function addWord(userId: number, word: string): number {
  return Number(run(
    'INSERT INTO words (user_id, word, meaning_vi) VALUES (?, ?, ?)',
    userId,
    word,
    `nghĩa ${word}`,
  ).lastInsertRowid);
}

test('thẻ mới được xếp lịch và ghi log khi chấm điểm', () => {
  const userId = createUser();
  const wordId = addWord(userId, 'alpha');
  const now = new Date();

  const result = grade(userId, wordId, 3, now);
  const row = get<{ state: number; due: string; reps: number }>(
    'SELECT state, due, reps FROM words WHERE id = ?',
    wordId,
  );
  const log = get<{ rating: number; state_before: number }>(
    'SELECT rating, state_before FROM review_logs WHERE word_id = ?',
    wordId,
  );

  assert.ok(row);
  assert.notEqual(row.state, 0);
  assert.equal(row.reps, 1);
  assert.ok(new Date(row.due) > now);
  assert.equal(log?.rating, 3);
  assert.equal(log?.state_before, 0);
  assert.equal(result.xp, 2);
});

test('chấm Quên trên thẻ đã học làm tăng lapses và đưa thẻ quay lại phiên', () => {
  const userId = createUser();
  const wordId = addWord(userId, 'beta');
  const firstReview = new Date('2026-12-01T08:00:00Z');
  grade(userId, wordId, 3, firstReview);
  grade(userId, wordId, 3, new Date('2026-12-03T08:00:00Z'));
  const result = grade(userId, wordId, 1, new Date('2026-12-10T08:00:00Z'));
  const row = get<{ lapses: number }>('SELECT lapses FROM words WHERE id = ?', wordId);

  assert.ok(row && row.lapses >= 1);
  assert.equal(result.again, true);
});

test('giới hạn từ mới mỗi ngày và đồng bộ countDue với hàng đợi', () => {
  const userId = createUser();
  for (let index = 0; index < NEW_PER_DAY + 4; index++) addWord(userId, `word-${index}`);

  const due = dueCards(userId);
  assert.equal(due.cards.length, NEW_PER_DAY);
  assert.equal(due.newLeft, NEW_PER_DAY);
  assert.equal(countDue(userId), due.dueCount);
});

test('không thể chấm điểm hoặc bỏ qua từ của người dùng khác', () => {
  const ownerId = createUser();
  const otherUserId = createUser();
  const wordId = addWord(ownerId, 'private');

  assert.throws(() => grade(otherUserId, wordId, 3), /Không tìm thấy thẻ/);
  assert.throws(() => markKnown(otherUserId, wordId), /Không tìm thấy thẻ/);
  assert.equal(get<{ known: number }>('SELECT known FROM words WHERE id = ?', wordId)?.known, 0);
});

test('định dạng thời gian và ngày mới theo múi giờ Việt Nam', () => {
  assert.equal(formatInterval(30_000), '<1 phút');
  assert.equal(formatInterval(10 * 60_000), '10 phút');
  assert.equal(formatInterval(3 * 86_400_000), '3 ngày');
  assert.equal(localDay(new Date('2026-12-18T18:00:00Z')), '2026-12-19');
});
