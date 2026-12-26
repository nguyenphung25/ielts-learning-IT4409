import { all, get } from '../db/index.ts';
import { addDays, localDay } from '../lib/time.ts';
import { optionalModule } from '../modules.ts';

const review = await optionalModule<{ countDue(userId: number): number }>('services/review');

/** Cấp độ: lên cấp n+1 cần tổng 50·n·(n+1) XP (100, 300, 600, …) */
export function levelOf(totalXp: number) {
  let level = 1;
  while (50 * level * (level + 1) <= totalXp) level++;
  const floor = 50 * (level - 1) * level;
  const ceil = 50 * level * (level + 1);
  return { level, current: totalXp - floor, needed: ceil - floor };
}

/** Số ngày liên tiếp có XP, tính lùi từ hôm nay (hôm nay chưa học thì tính từ hôm qua) */
export function streakOf(days: Set<string>, today = localDay()) {
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export const DAILY_GOAL = 50;

function todayStatsOf(userId: number, today: string) {
  const row = get<{
    reviews: number; newWords: number; practice: number;
    watchSeconds: number; shadow: number; dictation: number;
  }>(
    `SELECT reviews, new_words AS newWords, practice, watch_seconds AS watchSeconds, shadow, dictation
     FROM activity WHERE user_id = ? AND day = ?`,
    userId, today,
  );
  return { reviews: 0, newWords: 0, practice: 0, watchSeconds: 0, shadow: 0, dictation: 0, ...row };
}

function vocabStatsOf(userId: number) {
  const empty = { total: 0, known: 0, learning: 0, fresh: 0 };
  // Bảng words thuộc mô-đun tuỳ chọn nên có thể chưa được tạo
  if (!get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'words'")) return empty;
  const row = get<typeof empty>(
    `SELECT COUNT(*) AS total,
       COALESCE(SUM(known = 1), 0) AS known,
       COALESCE(SUM(known = 0 AND state > 0), 0) AS learning,
       COALESCE(SUM(known = 0 AND state = 0), 0) AS fresh
     FROM words WHERE user_id = ?`,
    userId,
  );
  return { ...empty, ...row };
}

export function homeSummary(userId: number) {
  const today = localDay();
  const rows = all<{ day: string; xp: number }>(
    'SELECT day, xp FROM activity WHERE user_id = ? AND xp > 0 AND day <= ?',
    userId, today,
  );
  const total = get<{ t: number }>('SELECT COALESCE(SUM(xp), 0) AS t FROM activity WHERE user_id = ?', userId)!.t;
  const byDay = new Map(rows.map((r) => [r.day, r.xp]));
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    return { day, xp: byDay.get(day) ?? 0 };
  });
  const dueCount = review?.countDue(userId) ?? 0;
  const todayStats = todayStatsOf(userId, today);
  const plan: { id: 'review' | 'video' | 'practice'; done: boolean }[] = [
    { id: 'review', done: todayStats.reviews >= 5 || (dueCount === 0 && todayStats.reviews > 0) },
    { id: 'video', done: todayStats.watchSeconds >= 120 || todayStats.shadow > 0 || todayStats.dictation > 0 },
    { id: 'practice', done: todayStats.practice > 0 || todayStats.newWords >= 3 },
  ];
  return {
    xpToday: byDay.get(today) ?? 0,
    xpTotal: total,
    ...levelOf(total),
    streak: streakOf(new Set(byDay.keys()), today),
    dueCount,
    last7: last14.slice(-7),
    last14,
    todayStats,
    vocabStats: vocabStatsOf(userId),
    dailyGoal: DAILY_GOAL,
    plan,
  };
}
