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

export function homeSummary(userId: number) {
  const today = localDay();
  const rows = all<{ day: string; xp: number }>(
    'SELECT day, xp FROM activity WHERE user_id = ? AND xp > 0 AND day <= ?',
    userId, today,
  );
  const total = get<{ t: number }>('SELECT COALESCE(SUM(xp), 0) AS t FROM activity WHERE user_id = ?', userId)!.t;
  const byDay = new Map(rows.map((r) => [r.day, r.xp]));
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, xp: byDay.get(day) ?? 0 };
  });
  return {
    xpToday: byDay.get(today) ?? 0,
    xpTotal: total,
    ...levelOf(total),
    streak: streakOf(new Set(byDay.keys()), today),
    dueCount: review?.countDue(userId) ?? 0,
    last7,
  };
}
