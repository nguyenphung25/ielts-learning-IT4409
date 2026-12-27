import { run } from '../db/index.ts';
import { localDay } from '../lib/time.ts';

/** Bảng điểm XP chung: ai cộng XP thì lấy số ở đây, không tự đặt số */
export const XP = {
  newWord: 3,
  review: 2,
  practiceCorrect: 3,
  watchMinute: 1,
  shadowSentence: 3,
  dictationCorrect: 4,
  tenseRecognize: 1,
  tenseUse: 3,
  tenseRetry: 1,
  tenseWriting: 8,
} as const;

const counters = ['reviews', 'new_words', 'practice', 'watch_seconds', 'shadow', 'dictation'] as const;
type Field = typeof counters[number];

export async function addXp(userId: number, amount: number, field?: Field, count = 1, now = new Date()): Promise<void> {
  if (field !== undefined && !counters.includes(field)) throw new Error('Bộ đếm không hợp lệ');
  const day = localDay(now);
  const column = field ? ', ' + field : '';
  const update = field ? `, ${field} = activity.${field} + EXCLUDED.${field}` : '';
  await run(
    `INSERT INTO activity (user_id, day, xp${column}) VALUES (?, ?, ?${field ? ', ?' : ''})
     ON CONFLICT (user_id, day) DO UPDATE SET xp = activity.xp + EXCLUDED.xp${update}`,
    userId, day, amount, ...(field ? [count] : []),
  );
}
