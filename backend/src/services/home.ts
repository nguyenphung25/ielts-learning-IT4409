import { all, get } from '../db/index.ts';
import { addDays, localDay } from '../lib/time.ts';
import { optionalModule } from '../modules.ts';
import { getUserSettings } from './settings.ts';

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
    dailyGoal: getUserSettings(userId).dailyGoal,
    plan,
  };
}

/** Chuỗi ngày dài nhất từng đạt */
export function bestStreakOf(days: Set<string>) {
  let best = 0;
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue; // chỉ đếm từ ngày đầu mỗi chuỗi
    let n = 1;
    while (days.has(addDays(day, n))) n++;
    best = Math.max(best, n);
  }
  return best;
}

interface DayRow {
  day: string; xp: number; reviews: number; newWords: number; practice: number;
  watchSeconds: number; shadow: number; dictation: number;
}

function vocabBreakdownOf(userId: number) {
  const empty = { total: 0, fresh: 0, learning: 0, reviewing: 0, known: 0 };
  if (!get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'words'")) return empty;
  // state theo FSRS: 0 mới, 1 đang học, 2 ôn tập, 3 học lại
  const row = get<typeof empty>(
    `SELECT COUNT(*) AS total,
       COALESCE(SUM(known = 0 AND state = 0), 0) AS fresh,
       COALESCE(SUM(known = 0 AND state IN (1, 3)), 0) AS learning,
       COALESCE(SUM(known = 0 AND state = 2), 0) AS reviewing,
       COALESCE(SUM(known = 1), 0) AS known
     FROM words WHERE user_id = ?`,
    userId,
  );
  return { ...empty, ...row };
}

export function progressSummary(userId: number) {
  const today = localDay();
  const rows = all<DayRow>(
    `SELECT day, xp, reviews, new_words AS newWords, practice, watch_seconds AS watchSeconds, shadow, dictation
     FROM activity WHERE user_id = ? AND day <= ?`,
    userId, today,
  );
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const lastDays = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
  const sum = (key: Exclude<keyof DayRow, 'day'>) => rows.reduce((total, r) => total + r[key], 0);

  const xpTotal = sum('xp');
  const studied = new Set(rows.filter((r) => r.xp > 0).map((r) => r.day));
  const bestStreak = bestStreakOf(studied);
  const totals = {
    reviews: sum('reviews'),
    newWords: sum('newWords'),
    practice: sum('practice'),
    watchMinutes: Math.floor(sum('watchSeconds') / 60),
    shadow: sum('shadow'),
    dictation: sum('dictation'),
  };
  const vocab = vocabBreakdownOf(userId);
  const milestone = (id: string, emoji: string, title: string, desc: string, value: number, target: number) =>
    ({ id, emoji, title, desc, unlocked: value >= target, progress: Math.min(value, target), target });

  return {
    dailyGoal: getUserSettings(userId).dailyGoal,
    ...levelOf(xpTotal),
    xpTotal,
    streak: streakOf(studied, today),
    bestStreak,
    last30: lastDays(30).map((day): DayRow => byDay.get(day)
      ?? { day, xp: 0, reviews: 0, newWords: 0, practice: 0, watchSeconds: 0, shadow: 0, dictation: 0 }),
    heatmap: lastDays(84).map((day) => ({ day, xp: byDay.get(day)?.xp ?? 0 })),
    totals,
    vocab,
    milestones: [
      milestone('first-word', '🌱', 'Từ đầu tiên', 'Lưu từ vựng đầu tiên', vocab.total, 1),
      milestone('words-50', '📚', 'Kho 50 từ', 'Lưu 50 từ vào sổ', vocab.total, 50),
      milestone('streak-7', '🔥', 'Một tuần bền bỉ', 'Học 7 ngày liên tiếp', bestStreak, 7),
      milestone('reviews-100', '🧠', '100 lượt ôn', 'Ôn thẻ 100 lần', totals.reviews, 100),
      milestone('xp-500', '🏆', '500 XP', 'Tích luỹ 500 XP', xpTotal, 500),
      milestone('speak-10', '🎙️', 'Luyện tai, luyện miệng', 'Làm 10 câu shadowing hoặc chính tả', totals.shadow + totals.dictation, 10),
    ],
  };
}
