import { fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import { all, get, run, tx } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { localDay } from '../lib/time.ts';
import { addXp, XP } from './activity.ts';
import { getUserSettings } from './settings.ts';
import { toWord, type WordRow } from './words.ts';

export const NEW_PER_DAY = 10;
const LEARN_AHEAD_MS = 20 * 60_000;

export const scheduler = fsrs(generatorParameters({
  request_retention: 0.9,
  maximum_interval: 36500,
  enable_fuzz: true,
  enable_short_term: true,
}));

export interface FsrsRow {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
}

export function toCard(row: FsrsRow): Card {
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsed_days,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as Card['state'],
    last_review: row.last_review ? new Date(row.last_review) : undefined,
  };
}

export function formatInterval(milliseconds: number): string {
  const minutes = milliseconds / 60_000;
  if (minutes < 1) return '<1 phút';
  if (minutes < 60) return `${Math.round(minutes)} phút`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} giờ`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)} ngày`;
  if (days < 365) return `${(days / 30).toFixed(1).replace('.0', '').replace('.', ',')} tháng`;
  return `${(days / 365).toFixed(1).replace('.0', '').replace('.', ',')} năm`;
}

const GRADES = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const;

export function previewIntervals(row: FsrsRow, now = new Date()): Record<1 | 2 | 3 | 4, string> {
  const preview = scheduler.repeat(toCard(row), now);
  const intervals = {} as Record<1 | 2 | 3 | 4, string>;
  for (const grade of GRADES) {
    const rating = Number(grade) as 1 | 2 | 3 | 4;
    intervals[rating] = formatInterval(preview[grade].card.due.getTime() - now.getTime());
  }
  return intervals;
}

function startOfToday(): string {
  return new Date(`${localDay()}T00:00:00+07:00`).toISOString();
}

async function newPerDay(userId: number): Promise<number> {
  try {
    return (await getUserSettings(userId)).newPerDay;
  } catch (error) {
    // Bài kiểm thử cô lập có thể chưa tạo bảng user_settings
    if (
      error instanceof Error
      && (
        (error as { code?: string }).code === '42P01'
        || error.message.includes('does not exist')
        || error.message.includes('no such table')
      )
    ) {
      return NEW_PER_DAY;
    }
    throw error;
  }
}

const newWordsLeft = async (userId: number) =>
  Math.max(0, (await newPerDay(userId)) - (await newIntroducedToday(userId)));

async function newIntroducedToday(userId: number): Promise<number> {
  return (await get<{ n: number }>(
    `SELECT COUNT(DISTINCT word_id) AS n
     FROM review_logs WHERE user_id = ? AND state_before = 0 AND reviewed_at >= ?`,
    userId,
    startOfToday(),
  ))?.n ?? 0;
}

export type ReviewCard = ReturnType<typeof toWord> & {
  state: number;
  lapses: number;
  intervals: Record<1 | 2 | 3 | 4, string>;
};

export function toReviewCard(row: WordRow & FsrsRow): ReviewCard {
  return { ...toWord(row), state: row.state, lapses: row.lapses, intervals: previewIntervals(row) };
}

export async function dueCards(userId: number) {
  const ahead = new Date(Date.now() + LEARN_AHEAD_MS).toISOString();
  const newLeft = await newWordsLeft(userId);
  const due = await all<WordRow & FsrsRow>(
    `SELECT * FROM words
     WHERE user_id = ? AND known = 0 AND state != 0 AND due <= ?
     ORDER BY due LIMIT 200`,
    userId,
    ahead,
  );
  const fresh = newLeft > 0
    ? await all<WordRow & FsrsRow>(
      `SELECT * FROM words
       WHERE user_id = ? AND known = 0 AND state = 0
       ORDER BY created_at, id LIMIT ?`,
      userId,
      newLeft,
    )
    : [];
  const cards = [...due, ...fresh].map(toReviewCard);
  return { cards, dueCount: cards.length, newLeft };
}

export async function countDue(userId: number): Promise<number> {
  const ahead = new Date(Date.now() + LEARN_AHEAD_MS).toISOString();
  const due = (await get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM words
     WHERE user_id = ? AND known = 0 AND state != 0 AND due <= ?`,
    userId,
    ahead,
  ))?.n ?? 0;
  const fresh = (await get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM words WHERE user_id = ? AND known = 0 AND state = 0',
    userId,
  ))?.n ?? 0;
  return due + Math.min(fresh, await newWordsLeft(userId));
}

function snapshot(row: FsrsRow): FsrsRow {
  const {
    due, stability, difficulty, elapsed_days, scheduled_days,
    learning_steps, reps, lapses, state, last_review,
  } = row;
  return {
    due, stability, difficulty, elapsed_days, scheduled_days,
    learning_steps, reps, lapses, state, last_review,
  };
}

async function writeFsrs(userId: number, wordId: number, fields: FsrsRow) {
  await run(
    `UPDATE words SET due = ?, stability = ?, difficulty = ?, elapsed_days = ?, scheduled_days = ?,
     learning_steps = ?, reps = ?, lapses = ?, state = ?, last_review = ?
     WHERE id = ? AND user_id = ?`,
    fields.due,
    fields.stability,
    fields.difficulty,
    fields.elapsed_days,
    fields.scheduled_days,
    fields.learning_steps,
    fields.reps,
    fields.lapses,
    fields.state,
    fields.last_review,
    wordId,
    userId,
  );
}

async function findWord(userId: number, wordId: number) {
  return get<WordRow & FsrsRow>('SELECT * FROM words WHERE id = ? AND user_id = ?', wordId, userId);
}

function xpFor(rating: number): number {
  return rating === Rating.Again ? 1 : XP.review;
}

export async function grade(userId: number, wordId: number, rating: Grade, now = new Date()) {
  return tx(async () => {
    const row = await get<WordRow & FsrsRow>(
      'SELECT * FROM words WHERE id = ? AND user_id = ?',
      wordId,
      userId,
    );
    if (!row) throw new HttpError(404, 'Không tìm thấy từ');
    if (row.known) throw new HttpError(409, 'Từ này đã được đánh dấu là đã thuộc');

    const { card } = scheduler.next(toCard(row), now, rating);
    await writeFsrs(userId, wordId, {
      ...card,
      due: card.due.toISOString(),
      last_review: now.toISOString(),
    });
    await run(
      `INSERT INTO review_logs
       (user_id, word_id, rating, state_before, stability, difficulty, scheduled_days, reviewed_at,
        prev_state_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      userId,
      wordId,
      rating,
      row.state,
      card.stability,
      card.difficulty,
      card.scheduled_days,
      now.toISOString(),
      JSON.stringify(snapshot(row)),
    );
    const xp = xpFor(rating);
    await addXp(userId, xp, 'reviews', 1, now);

    const updated = await get<WordRow & FsrsRow>(
      'SELECT * FROM words WHERE id = ? AND user_id = ?',
      wordId,
      userId,
    );
    if (!updated) throw new Error('Review update did not persist');

    return {
      card: toReviewCard(updated),
      again: card.due.getTime() - now.getTime() < LEARN_AHEAD_MS,
      xp,
    };
  });
}

export async function undoLastReview(userId: number) {
  return tx(async () => {
    const log = await get<{
      id: number;
      word_id: number;
      rating: number;
      reviewed_at: string;
      prev_state_json: string;
    }>(
      `SELECT l.id, l.word_id, l.rating, l.reviewed_at, l.prev_state_json
       FROM review_logs l JOIN words w ON w.id = l.word_id AND w.user_id = l.user_id
       WHERE l.user_id = ? AND l.prev_state_json IS NOT NULL AND w.known = 0
       ORDER BY l.id DESC LIMIT 1`,
      userId,
    );
    if (!log) throw new HttpError(404, 'Không có lượt ôn gần đây để hoàn tác');

    await writeFsrs(userId, log.word_id, JSON.parse(log.prev_state_json) as FsrsRow);
    await run('DELETE FROM review_logs WHERE id = ? AND user_id = ?', log.id, userId);
    // Trừ lại điểm và bộ đếm để hoàn tác rồi chấm lại không cộng XP hai lần
    await addXp(userId, -xpFor(log.rating), 'reviews', -1, new Date(log.reviewed_at));

    const restored = await findWord(userId, log.word_id);
    if (!restored) throw new Error('Undo did not persist');
    return { card: toReviewCard(restored) };
  });
}

export async function resetWordProgress(userId: number, wordId: number) {
  return tx(async () => {
    if (!(await findWord(userId, wordId))) throw new HttpError(404, 'Không tìm thấy từ');
    await writeFsrs(userId, wordId, {
      due: new Date().toISOString(),
      stability: 0,
      difficulty: 0,
      elapsed_days: 0,
      scheduled_days: 0,
      learning_steps: 0,
      reps: 0,
      lapses: 0,
      state: 0,
      last_review: null,
    });
    await run('UPDATE words SET known = 0 WHERE id = ? AND user_id = ?', wordId, userId);
    // Giữ lịch sử nhưng không cho hoàn tác về tiến độ trước khi đặt lại
    await run('UPDATE review_logs SET prev_state_json = NULL WHERE word_id = ? AND user_id = ?', wordId, userId);
    return { card: toReviewCard((await findWord(userId, wordId))!) };
  });
}

export async function hardWords(userId: number): Promise<ReviewCard[]> {
  return (await all<WordRow & FsrsRow>(
    `SELECT * FROM words
     WHERE user_id = ? AND known = 0 AND lapses >= 2
     ORDER BY lapses DESC, word LIMIT 50`,
    userId,
  )).map(toReviewCard);
}

interface PhraseRow extends FsrsRow {
  id: number;
  phrase: string;
  meaning_vi: string;
  note: string;
  sentence: string;
  video_id: string | null;
  video_time: number | null;
  created_at: string;
}

/** Cùng khuôn với thẻ từ để giao diện dùng chung thẻ lật; ghi chú hiện ở chỗ định nghĩa. */
function toPhraseCard(row: PhraseRow): ReviewCard {
  return {
    id: row.id,
    word: row.phrase,
    meaningVi: row.meaning_vi,
    ipa: '',
    audio: '',
    pos: '',
    definition: row.note,
    sentence: row.sentence,
    sentenceVi: '',
    videoId: row.video_id,
    videoTime: row.video_time,
    source: row.video_id ? 'video' : 'manual',
    note: row.note,
    status: row.state === 0 ? 'new' : 'learning',
    due: row.due,
    createdAt: row.created_at,
    state: row.state,
    lapses: row.lapses,
    intervals: previewIntervals(row),
  };
}

async function newPhrasesLeft(userId: number): Promise<number> {
  const introduced = (await get<{ n: number }>(
    `SELECT COUNT(DISTINCT phrase_id) AS n FROM phrase_logs
     WHERE user_id = ? AND state_before = 0 AND reviewed_at >= ?`,
    userId,
    startOfToday(),
  ))?.n ?? 0;
  return Math.max(0, (await newPerDay(userId)) - introduced);
}

export async function duePhrases(userId: number) {
  const ahead = new Date(Date.now() + LEARN_AHEAD_MS).toISOString();
  const newLeft = await newPhrasesLeft(userId);
  const due = await all<PhraseRow>(
    'SELECT * FROM phrases WHERE user_id = ? AND state != 0 AND due <= ? ORDER BY due LIMIT 200',
    userId,
    ahead,
  );
  const fresh = newLeft > 0
    ? await all<PhraseRow>('SELECT * FROM phrases WHERE user_id = ? AND state = 0 ORDER BY created_at, id LIMIT ?', userId, newLeft)
    : [];
  const cards = [...due, ...fresh].map(toPhraseCard);
  return { cards, dueCount: cards.length, newLeft };
}

export async function countDuePhrases(userId: number): Promise<number> {
  const ahead = new Date(Date.now() + LEARN_AHEAD_MS).toISOString();
  const row = (await get<{ due: number; fresh: number }>(
    `SELECT COUNT(*) FILTER (WHERE state != 0 AND due <= ?) AS due,
            COUNT(*) FILTER (WHERE state = 0) AS fresh
     FROM phrases WHERE user_id = ?`,
    ahead,
    userId,
  ))!;
  return row.due + Math.min(row.fresh, await newPhrasesLeft(userId));
}

export async function gradePhrase(userId: number, phraseId: number, rating: Grade, now = new Date()) {
  return tx(async () => {
    const find = () => get<PhraseRow>('SELECT * FROM phrases WHERE id = ? AND user_id = ?', phraseId, userId);
    const row = await find();
    if (!row) throw new HttpError(404, 'Không tìm thấy mẫu câu');

    const { card } = scheduler.next(toCard(row), now, rating);
    await run(
      `UPDATE phrases SET due = ?, stability = ?, difficulty = ?, elapsed_days = ?, scheduled_days = ?,
       learning_steps = ?, reps = ?, lapses = ?, state = ?, last_review = ?
       WHERE id = ? AND user_id = ?`,
      card.due.toISOString(),
      card.stability,
      card.difficulty,
      card.elapsed_days,
      card.scheduled_days,
      card.learning_steps,
      card.reps,
      card.lapses,
      card.state,
      now.toISOString(),
      phraseId,
      userId,
    );
    await run(
      'INSERT INTO phrase_logs (user_id, phrase_id, rating, state_before, reviewed_at) VALUES (?, ?, ?, ?, ?)',
      userId,
      phraseId,
      rating,
      row.state,
      now.toISOString(),
    );
    const xp = xpFor(rating);
    await addXp(userId, xp, 'reviews', 1, now);
    return {
      card: toPhraseCard((await find())!),
      again: card.due.getTime() - now.getTime() < LEARN_AHEAD_MS,
      xp,
    };
  });
}

const WARMUP_SIZE = 5;
const SECONDS_PER_CARD = 12;
const WARMUP_PRIORITY = { lapse: 0, overdue: 1, new: 2 } as const;

/** Vài thẻ cần cứu nhất (hay quên → quá hạn → mới) cho lượt khởi động. */
export async function warmup(userId: number) {
  const now = Date.now();
  const [wordDueList, phraseDueList] = await Promise.all([dueCards(userId), duePhrases(userId)]);
  const candidates = [
    ...wordDueList.cards.map((card) => ({ kind: 'word' as const, card })),
    ...phraseDueList.cards.map((card) => ({ kind: 'phrase' as const, card })),
  ].map(({ kind, card }) => {
    const reason: keyof typeof WARMUP_PRIORITY = card.state === 0 ? 'new' : card.lapses >= 2 ? 'lapse' : 'overdue';
    const overdueDays = card.state === 0 ? 0 : Math.max(0, Math.floor((now - Date.parse(card.due)) / 86_400_000));
    return { kind, id: card.id, term: card.word, meaningVi: card.meaningVi, lapses: card.lapses, reason, overdueDays, due: card.due };
  });
  candidates.sort((a, b) => WARMUP_PRIORITY[a.reason] - WARMUP_PRIORITY[b.reason]
    || b.lapses - a.lapses
    || a.due.localeCompare(b.due));

  const [wordsDue, phrasesDue] = await Promise.all([countDue(userId), countDuePhrases(userId)]);
  const totalDue = wordsDue + phrasesDue;
  return {
    cards: candidates.slice(0, WARMUP_SIZE).map(({ due: _due, ...card }) => card),
    totalDue,
    wordsDue,
    phrasesDue,
    minutes: Math.ceil((totalDue * SECONDS_PER_CARD) / 60),
  };
}
