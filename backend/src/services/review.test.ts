import assert from 'node:assert/strict';
import { after, test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { closeDb, run, get } = await import('../db/index.ts');
const {
  grade, countDue, dueCards, formatInterval, hardWords, NEW_PER_DAY, undoLastReview, resetWordProgress,
  countDuePhrases, duePhrases, gradePhrase, warmup,
} = await import('./review.ts');
const { localDay } = await import('../lib/time.ts');

await migrate();
after(async () => {
  await closeDb();
});

async function createUser(): Promise<number> {
  return (await get<{ id: number }>(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?) RETURNING id',
    `${crypto.randomUUID()}@test.local`,
    'Test',
    'x',
  ))!.id;
}

async function addWord(userId: number, word: string): Promise<number> {
  return (await get<{ id: number }>(
    'INSERT INTO words (user_id, word, meaning_vi) VALUES (?, ?, ?) RETURNING id',
    userId,
    word,
    `nghĩa ${word}`,
  ))!.id;
}

test('thẻ mới được xếp lịch và ghi lịch sử FSRS', async () => {
  const userId = await createUser();
  const wordId = await addWord(userId, 'alpha');
  const now = new Date();
  const result = await grade(userId, wordId, 3, now);
  const row = await get<{ state: number; due: string; reps: number }>(
    'SELECT state, due, reps FROM words WHERE id = ?',
    wordId,
  );
  const log = await get<{ rating: number; state_before: number }>(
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

test('chọn Quên cho thẻ đã học làm tăng lapse và thẻ quay lại phiên', async () => {
  const userId = await createUser();
  const wordId = await addWord(userId, 'beta');
  await grade(userId, wordId, 3, new Date('2026-12-01T08:00:00Z'));
  await grade(userId, wordId, 3, new Date('2026-12-03T08:00:00Z'));
  const result = await grade(userId, wordId, 1, new Date('2026-12-10T08:00:00Z'));
  const row = await get<{ lapses: number }>('SELECT lapses FROM words WHERE id = ?', wordId);

  assert.ok(row && row.lapses >= 1);
  assert.equal(result.again, true);
});

test('countDue và danh sách thẻ tôn trọng quota từ mới mỗi ngày', async () => {
  const userId = await createUser();
  for (let index = 0; index < NEW_PER_DAY + 4; index++) await addWord(userId, `word-${index}`);

  const due = await dueCards(userId);
  assert.equal(due.cards.length, NEW_PER_DAY);
  assert.equal(due.newLeft, NEW_PER_DAY);
  assert.equal(await countDue(userId), due.dueCount);
});

test('truy vấn ôn tập luôn giới hạn vào đúng tài khoản', async () => {
  const ownerId = await createUser();
  const otherUserId = await createUser();
  const wordId = await addWord(ownerId, 'private');

  await assert.rejects(() => grade(otherUserId, wordId, 3), /Không tìm thấy từ/);
  assert.equal((await dueCards(otherUserId)).dueCount, 0);
  assert.equal((await hardWords(otherUserId)).length, 0);
});

const fsrsColumns = `due, stability, difficulty, elapsed_days, scheduled_days,
  learning_steps, reps, lapses, state, last_review`;
const fsrsOf = (wordId: number) => get(`SELECT ${fsrsColumns} FROM words WHERE id = ?`, wordId);
const logCount = async (wordId: number) =>
  (await get<{ n: number }>('SELECT COUNT(*) AS n FROM review_logs WHERE word_id = ?', wordId))?.n;

test('hoàn tác khôi phục đúng trạng thái FSRS, xoá log, trả lại XP và cách ly tài khoản', async () => {
  const userId = await createUser();
  const otherUserId = await createUser();
  const wordId = await addWord(userId, 'gamma');
  await grade(userId, wordId, 3, new Date('2026-12-01T08:00:00Z'));
  const before = await fsrsOf(wordId);
  await grade(userId, wordId, 1, new Date('2026-12-05T08:00:00Z'));

  await assert.rejects(() => undoLastReview(otherUserId), /Không có lượt ôn gần đây/);
  assert.equal(await logCount(wordId), 2);

  assert.equal((await undoLastReview(userId)).card.id, wordId);
  assert.deepEqual(await fsrsOf(wordId), before);
  assert.equal(await logCount(wordId), 1);
  assert.equal((await get<{ n: number }>('SELECT SUM(xp) AS n FROM activity WHERE user_id = ?', userId))?.n, 2);

  await undoLastReview(userId);
  assert.equal(await logCount(wordId), 0);
  await assert.rejects(() => undoLastReview(userId), /Không có lượt ôn gần đây/);
});

test('đặt lại tiến độ đưa thẻ về trạng thái mới và chặn tài khoản khác', async () => {
  const userId = await createUser();
  const wordId = await addWord(userId, 'delta');
  await grade(userId, wordId, 3);
  await run('UPDATE words SET known = 1 WHERE id = ?', wordId);

  const otherId = await createUser();
  await assert.rejects(() => resetWordProgress(otherId, wordId), /Không tìm thấy từ/);
  await resetWordProgress(userId, wordId);
  const row = (await get<Record<string, unknown>>('SELECT * FROM words WHERE id = ?', wordId))!;
  for (const key of [
    'state', 'reps', 'lapses', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'learning_steps', 'known',
  ]) assert.equal(row[key], 0, key);
  assert.equal(row.last_review, null);
  await assert.rejects(() => undoLastReview(userId), /Không có lượt ôn gần đây/);
});

test('định dạng thời gian và tính đầu ngày theo giờ Việt Nam', () => {
  assert.equal(formatInterval(30_000), '<1 phút');
  assert.equal(formatInterval(10 * 60_000), '10 phút');
  assert.equal(formatInterval(3 * 86_400_000), '3 ngày');
  assert.equal(localDay(new Date('2026-12-18T18:00:00Z')), '2026-12-19');
});

const addPhrase = async (userId: number, phrase: string) => (await get<{ id: number }>(
  'INSERT INTO phrases (user_id, phrase, meaning_vi) VALUES (?, ?, ?) RETURNING id', userId, phrase, `nghĩa ${phrase}`,
))!.id;

test('mẫu câu được xếp lịch FSRS, cộng XP và cách ly tài khoản', async () => {
  const userId = await createUser();
  const phraseId = await addPhrase(userId, 'on the other hand');
  assert.equal((await duePhrases(userId)).cards[0].word, 'on the other hand');

  const otherId = await createUser();
  await assert.rejects(() => gradePhrase(otherId, phraseId, 3), /Không tìm thấy mẫu câu/);
  const now = new Date();
  const result = await gradePhrase(userId, phraseId, 4, now);
  assert.equal(result.xp, 2);
  assert.ok(new Date(result.card.due) > now);
  assert.equal((await duePhrases(userId)).dueCount, 0);
  assert.equal(await countDuePhrases(userId), 0);
  assert.equal((await get<{ n: number }>('SELECT SUM(xp) AS n FROM activity WHERE user_id = ?', userId))?.n, 2);
});

test('hạn mức thẻ mới lấy theo cài đặt của người dùng', async () => {
  const userId = await createUser();
  await run('INSERT INTO user_settings (user_id, new_per_day) VALUES (?, ?)', userId, 2);
  for (let index = 0; index < 4; index++) {
    await addWord(userId, `quota-${index}`);
    await addPhrase(userId, `phrase ${index}`);
  }
  assert.equal((await dueCards(userId)).dueCount, 2);
  assert.equal(await countDue(userId), 2);
  assert.equal((await duePhrases(userId)).dueCount, 2);

  await gradePhrase(userId, (await duePhrases(userId)).cards[0].id, 4);
  assert.equal((await duePhrases(userId)).newLeft, 1);
});

test('warmup trả tối đa 5 thẻ, ưu tiên hay quên rồi quá hạn rồi mới', async () => {
  const userId = await createUser();
  const past = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const hard = await addWord(userId, 'hard');
  const late = await addPhrase(userId, 'late phrase');
  await run('UPDATE words SET state = 2, lapses = 3, stability = 1, difficulty = 5, due = ?, last_review = ? WHERE id = ?', past, past, hard);
  await run('UPDATE phrases SET state = 2, stability = 1, difficulty = 5, due = ?, last_review = ? WHERE id = ?', past, past, late);
  for (let index = 0; index < 6; index++) await addWord(userId, `fresh-${index}`);

  const result = await warmup(userId);
  assert.equal(result.cards.length, 5);
  assert.deepEqual(result.cards.slice(0, 3).map((card) => card.reason), ['lapse', 'overdue', 'new']);
  assert.equal(result.cards[1].kind, 'phrase');
  assert.equal(result.cards[1].overdueDays, 3);
  assert.equal(result.totalDue, 8);
  assert.equal(result.minutes, 2);
  assert.deepEqual(await warmup(await createUser()), { cards: [], totalDue: 0, wordsDue: 0, phrasesDue: 0, minutes: 0 });
});
