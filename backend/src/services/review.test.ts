import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run, get } = await import('../db/index.ts');
const {
  grade, countDue, dueCards, formatInterval, hardWords, NEW_PER_DAY, undoLastReview, resetWordProgress,
  countDuePhrases, duePhrases, gradePhrase, warmup,
} = await import('./review.ts');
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

test('thẻ mới được xếp lịch và ghi lịch sử FSRS', () => {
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

test('chọn Quên cho thẻ đã học làm tăng lapse và thẻ quay lại phiên', () => {
  const userId = createUser();
  const wordId = addWord(userId, 'beta');
  grade(userId, wordId, 3, new Date('2026-12-01T08:00:00Z'));
  grade(userId, wordId, 3, new Date('2026-12-03T08:00:00Z'));
  const result = grade(userId, wordId, 1, new Date('2026-12-10T08:00:00Z'));
  const row = get<{ lapses: number }>('SELECT lapses FROM words WHERE id = ?', wordId);

  assert.ok(row && row.lapses >= 1);
  assert.equal(result.again, true);
});

test('countDue và danh sách thẻ tôn trọng quota từ mới mỗi ngày', () => {
  const userId = createUser();
  for (let index = 0; index < NEW_PER_DAY + 4; index++) addWord(userId, `word-${index}`);

  const due = dueCards(userId);
  assert.equal(due.cards.length, NEW_PER_DAY);
  assert.equal(due.newLeft, NEW_PER_DAY);
  assert.equal(countDue(userId), due.dueCount);
});

test('truy vấn ôn tập luôn giới hạn vào đúng tài khoản', () => {
  const ownerId = createUser();
  const otherUserId = createUser();
  const wordId = addWord(ownerId, 'private');

  assert.throws(() => grade(otherUserId, wordId, 3), /Không tìm thấy từ/);
  assert.equal(dueCards(otherUserId).dueCount, 0);
  assert.equal(hardWords(otherUserId).length, 0);
});

const fsrsColumns = `due, stability, difficulty, elapsed_days, scheduled_days,
  learning_steps, reps, lapses, state, last_review`;
const fsrsOf = (wordId: number) => get(`SELECT ${fsrsColumns} FROM words WHERE id = ?`, wordId);
const logCount = (wordId: number) =>
  get<{ n: number }>('SELECT COUNT(*) AS n FROM review_logs WHERE word_id = ?', wordId)?.n;

test('hoàn tác khôi phục đúng trạng thái FSRS, xoá log, trả lại XP và cách ly tài khoản', () => {
  const userId = createUser();
  const otherUserId = createUser();
  const wordId = addWord(userId, 'gamma');
  grade(userId, wordId, 3, new Date('2026-12-01T08:00:00Z'));
  const before = fsrsOf(wordId);
  grade(userId, wordId, 1, new Date('2026-12-05T08:00:00Z'));

  assert.throws(() => undoLastReview(otherUserId), /Không có lượt ôn gần đây/);
  assert.equal(logCount(wordId), 2);

  assert.equal(undoLastReview(userId).card.id, wordId);
  assert.deepEqual(fsrsOf(wordId), before);
  assert.equal(logCount(wordId), 1);
  assert.equal(get<{ n: number }>('SELECT SUM(xp) AS n FROM activity WHERE user_id = ?', userId)?.n, 2);

  undoLastReview(userId);
  assert.equal(logCount(wordId), 0);
  assert.throws(() => undoLastReview(userId), /Không có lượt ôn gần đây/);
});

test('đặt lại tiến độ đưa thẻ về trạng thái mới và chặn tài khoản khác', () => {
  const userId = createUser();
  const wordId = addWord(userId, 'delta');
  grade(userId, wordId, 3);
  run('UPDATE words SET known = 1 WHERE id = ?', wordId);

  assert.throws(() => resetWordProgress(createUser(), wordId), /Không tìm thấy từ/);
  resetWordProgress(userId, wordId);
  const row = get<Record<string, unknown>>('SELECT * FROM words WHERE id = ?', wordId)!;
  for (const key of [
    'state', 'reps', 'lapses', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'learning_steps', 'known',
  ]) assert.equal(row[key], 0, key);
  assert.equal(row.last_review, null);
  assert.throws(() => undoLastReview(userId), /Không có lượt ôn gần đây/);
});

test('định dạng thời gian và tính đầu ngày theo giờ Việt Nam', () => {
  assert.equal(formatInterval(30_000), '<1 phút');
  assert.equal(formatInterval(10 * 60_000), '10 phút');
  assert.equal(formatInterval(3 * 86_400_000), '3 ngày');
  assert.equal(localDay(new Date('2026-12-18T18:00:00Z')), '2026-12-19');
});

const addPhrase = (userId: number, phrase: string) => Number(run(
  'INSERT INTO phrases (user_id, phrase, meaning_vi) VALUES (?, ?, ?)', userId, phrase, `nghĩa ${phrase}`,
).lastInsertRowid);

test('mẫu câu được xếp lịch FSRS, cộng XP và cách ly tài khoản', () => {
  const userId = createUser();
  const phraseId = addPhrase(userId, 'on the other hand');
  assert.equal(duePhrases(userId).cards[0].word, 'on the other hand');

  assert.throws(() => gradePhrase(createUser(), phraseId, 3), /Không tìm thấy mẫu câu/);
  const now = new Date();
  const result = gradePhrase(userId, phraseId, 4, now);
  assert.equal(result.xp, 2);
  assert.ok(new Date(result.card.due) > now);
  assert.equal(duePhrases(userId).dueCount, 0);
  assert.equal(countDuePhrases(userId), 0);
  assert.equal(get<{ n: number }>('SELECT SUM(xp) AS n FROM activity WHERE user_id = ?', userId)?.n, 2);
});

test('hạn mức thẻ mới lấy theo cài đặt của người dùng', () => {
  const userId = createUser();
  run('INSERT INTO user_settings (user_id, new_per_day) VALUES (?, ?)', userId, 2);
  for (let index = 0; index < 4; index++) {
    addWord(userId, `quota-${index}`);
    addPhrase(userId, `phrase ${index}`);
  }
  assert.equal(dueCards(userId).dueCount, 2);
  assert.equal(countDue(userId), 2);
  assert.equal(duePhrases(userId).dueCount, 2);

  gradePhrase(userId, duePhrases(userId).cards[0].id, 4);
  assert.equal(duePhrases(userId).newLeft, 1);
});

test('warmup trả tối đa 5 thẻ, ưu tiên hay quên rồi quá hạn rồi mới', () => {
  const userId = createUser();
  const past = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const hard = addWord(userId, 'hard');
  const late = addPhrase(userId, 'late phrase');
  run('UPDATE words SET state = 2, lapses = 3, stability = 1, difficulty = 5, due = ?, last_review = ? WHERE id = ?', past, past, hard);
  run('UPDATE phrases SET state = 2, stability = 1, difficulty = 5, due = ?, last_review = ? WHERE id = ?', past, past, late);
  for (let index = 0; index < 6; index++) addWord(userId, `fresh-${index}`);

  const result = warmup(userId);
  assert.equal(result.cards.length, 5);
  assert.deepEqual(result.cards.slice(0, 3).map((card) => card.reason), ['lapse', 'overdue', 'new']);
  assert.equal(result.cards[1].kind, 'phrase');
  assert.equal(result.cards[1].overdueDays, 3);
  assert.equal(result.totalDue, 8);
  assert.equal(result.minutes, 2);
  assert.deepEqual(warmup(createUser()), { cards: [], totalDue: 0, wordsDue: 0, phrasesDue: 0, minutes: 0 });
});
