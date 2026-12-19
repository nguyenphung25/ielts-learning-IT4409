import { fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import { all, get, run, tx } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { localDay } from '../lib/time.ts';
import { addXp, XP } from './activity.ts';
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
  const months = days / 30;
  if (days < 365) return `${months.toFixed(1).replace('.0', '').replace('.', ',')} tháng`;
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

function newIntroducedToday(userId: number): number {
  return get<{ n: number }>(
    `SELECT COUNT(DISTINCT word_id) AS n
     FROM review_logs WHERE user_id = ? AND state_before = 0 AND reviewed_at >= ?`,
    userId,
    startOfToday(),
  )?.n ?? 0;
}

export function toReviewCard(row: WordRow & FsrsRow) {
  return { ...toWord(row), state: row.state, intervals: previewIntervals(row) };
}

export function dueCards(userId: number) {
  const ahead = new Date(Date.now() + LEARN_AHEAD_MS).toISOString();
  const newLeft = Math.max(0, NEW_PER_DAY - newIntroducedToday(userId));
  const due = all<WordRow & FsrsRow>(
    `SELECT * FROM words
     WHERE user_id = ? AND known = 0 AND state != 0 AND due <= ?
     ORDER BY due LIMIT 200`,
    userId,
    ahead,
  );
  const fresh = newLeft > 0
    ? all<WordRow & FsrsRow>(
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

export function countDue(userId: number): number {
  const ahead = new Date(Date.now() + LEARN_AHEAD_MS).toISOString();
  const due = get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM words
     WHERE user_id = ? AND known = 0 AND state != 0 AND due <= ?`,
    userId,
    ahead,
  )?.n ?? 0;
  const fresh = get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM words WHERE user_id = ? AND known = 0 AND state = 0',
    userId,
  )?.n ?? 0;
  return due + Math.min(fresh, Math.max(0, NEW_PER_DAY - newIntroducedToday(userId)));
}

export function grade(userId: number, wordId: number, rating: Grade, now = new Date()) {
  return tx(() => {
    const row = get<WordRow & FsrsRow>(
      'SELECT * FROM words WHERE id = ? AND user_id = ?',
      wordId,
      userId,
    );
    if (!row) throw new HttpError(404, 'Không tìm thấy thẻ');
    if (row.known) throw new HttpError(409, 'Từ này đã được đánh dấu là đã thuộc');

    const { card } = scheduler.next(toCard(row), now, rating);
    run(
      `UPDATE words SET due = ?, stability = ?, difficulty = ?, elapsed_days = ?, scheduled_days = ?,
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
      wordId,
      userId,
    );
    run(
      `INSERT INTO review_logs
       (user_id, word_id, rating, state_before, stability, difficulty, scheduled_days, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      userId,
      wordId,
      rating,
      row.state,
      card.stability,
      card.difficulty,
      card.scheduled_days,
      now.toISOString(),
    );
    const xp = rating === Rating.Again ? 1 : XP.review;
    addXp(userId, xp, 'reviews', 1, now);

    const updated = get<WordRow & FsrsRow>(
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

export function markKnown(userId: number, wordId: number): void {
  const result = run('UPDATE words SET known = 1 WHERE id = ? AND user_id = ?', wordId, userId);
  if (result.changes === 0) throw new HttpError(404, 'Không tìm thấy thẻ');
}

export function hardWords(userId: number) {
  return all<WordRow & FsrsRow>(
    `SELECT * FROM words
     WHERE user_id = ? AND known = 0 AND lapses >= 2
     ORDER BY lapses DESC, word LIMIT 50`,
    userId,
  ).map(toReviewCard);
}
