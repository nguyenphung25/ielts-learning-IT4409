import { run } from '../db/index.ts';
import { localDay } from '../lib/time.ts';

export const XP = {
  review: 2,
  practiceCorrect: 3,
} as const;

export function addXp(
  userId: number,
  xp: number,
  activity: 'reviews' | 'practice',
  count = 1,
  now = new Date(),
): void {
  const day = localDay(now);
  run(
    `INSERT INTO user_activity (user_id, day, xp, review_count, practice_count)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, day) DO UPDATE SET
       xp = xp + excluded.xp,
       review_count = review_count + excluded.review_count,
       practice_count = practice_count + excluded.practice_count`,
    userId,
    day,
    xp,
    activity === 'reviews' ? count : 0,
    activity === 'practice' ? count : 0,
  );
}
