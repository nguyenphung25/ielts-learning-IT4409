import { all, get } from '../db/index.ts';
import { addDays, localDay } from '../lib/time.ts';
import { optionalModule } from '../modules.ts';
import { getUserSettings } from './settings.ts';

const review = await optionalModule<{ countDue(userId: number): Promise<number> }>('services/review');

async function tableExists(table: string): Promise<boolean> {
  const row = await get<{ exists: boolean }>('SELECT to_regclass(?) IS NOT NULL AS exists', `public.${table}`);
  return Boolean(row?.exists);
}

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

async function todayStatsOf(userId: number, today: string) {
  const row = await get<{
    reviews: number; newWords: number; practice: number;
    watchSeconds: number; shadow: number; dictation: number;
  }>(
    `SELECT reviews, new_words AS "newWords", practice, watch_seconds AS "watchSeconds", shadow, dictation
     FROM activity WHERE user_id = ? AND day = ?`,
    userId, today,
  );
  return { reviews: 0, newWords: 0, practice: 0, watchSeconds: 0, shadow: 0, dictation: 0, ...row };
}

async function vocabStatsOf(userId: number) {
  const empty = { total: 0, known: 0, learning: 0, fresh: 0 };
  // Bảng words thuộc mô-đun tuỳ chọn nên có thể chưa được tạo
  if (!(await tableExists('words'))) return empty;
  const row = await get<typeof empty>(
    `SELECT COUNT(*) AS total,
       COUNT(*) FILTER (WHERE known = 1) AS known,
       COUNT(*) FILTER (WHERE known = 0 AND state > 0) AS learning,
       COUNT(*) FILTER (WHERE known = 0 AND state = 0) AS fresh
     FROM words WHERE user_id = ?`,
    userId,
  );
  return { ...empty, ...row };
}

async function countTableToday(table: string, userId: number, today: string): Promise<number> {
  if (!(await tableExists(table))) return 0;
  // created_at lưu theo UTC, cần chuyển sang giờ Việt Nam để khớp ngày localDay()
  return (await get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM ${table}
     WHERE user_id = ? AND to_char((created_at::timestamp AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') = ?`,
    userId, today,
  ))?.n ?? 0;
}

const ARCHAIC_EXAMPLE = /\b(deities|vestments|thou|thy|thee|hath|doth|wherefore|thereof)\b/i;

async function wordOfTheDayOf(today: string) {
  if (!(await tableExists('topic_words'))) return null;
  const rows = await all<{
    word: string; ipa: string; pos: string; meaningVi: string; example: string; exampleVi: string;
  }>(
    `SELECT word, ipa, pos, meaning_vi AS "meaningVi", example, example_vi AS "exampleVi"
     FROM topic_words ORDER BY id`,
  );
  if (!rows.length) return null;
  // Ưu tiên từ có ví dụ hiện đại, rõ nghĩa và chứa chính từ đó (tránh ví dụ cổ / lệch từ loại)
  const clean = rows.filter((r) => {
    if (!r.meaningVi || !r.example) return false;
    if (ARCHAIC_EXAMPLE.test(r.example)) return false;
    const stem = r.word.toLowerCase().slice(0, Math.max(3, r.word.length - 2));
    return r.example.toLowerCase().includes(stem);
  });
  const pool = clean.length ? clean : rows;
  let hash = 0;
  for (let i = 0; i < today.length; i++) hash = (hash * 31 + today.charCodeAt(i)) >>> 0;
  return pool[hash % pool.length] ?? null;
}

export async function homeSummary(userId: number) {
  const today = localDay();
  const rows = await all<{ day: string; xp: number }>(
    'SELECT day, xp FROM activity WHERE user_id = ? AND xp > 0 AND day <= ?',
    userId, today,
  );
  const total = (await get<{ t: number }>('SELECT COALESCE(SUM(xp), 0) AS t FROM activity WHERE user_id = ?', userId))!.t;
  const byDay = new Map(rows.map((r) => [r.day, r.xp]));
  const studiedDays = new Set(byDay.keys());
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    return { day, xp: byDay.get(day) ?? 0 };
  });
  const dueCount = (await review?.countDue(userId)) ?? 0;
  const todayStats = await todayStatsOf(userId, today);
  const vocabStats = await vocabStatsOf(userId);
  const streak = streakOf(studiedDays, today);
  const bestStreak = bestStreakOf(studiedDays);
  const speakToday = await countTableToday('speaking_attempts', userId, today);
  const fluencyToday = await countTableToday('fluency_sessions', userId, today);

  const plan: { id: 'review' | 'video' | 'practice'; done: boolean }[] = [
    { id: 'review', done: todayStats.reviews >= 5 || (dueCount === 0 && todayStats.reviews > 0) },
    { id: 'video', done: todayStats.watchSeconds >= 120 || todayStats.shadow > 0 || todayStats.dictation > 0 },
    { id: 'practice', done: todayStats.practice > 0 || todayStats.newWords >= 3 },
  ];

  const isNewLearner = vocabStats.total === 0 && dueCount === 0;
  const reviewTarget = dueCount > 0 ? Math.min(5, dueCount) : 5;
  const shadowDoneCount = todayStats.shadow + todayStats.dictation;

  const todaySteps = [
    isNewLearner
      ? {
        key: 'review' as const,
        title: 'Chọn chủ đề IELTS đầu tiên',
        desc: 'Sổ từ của bạn đang trống — chọn 1 chủ đề IELTS để lưu từ đầu tiên hoặc làm bài Ước lượng vốn từ (3 phút)',
        link: '/topics',
        done: false,
        progress: '0 từ trong sổ',
      }
      : {
        key: 'review' as const,
        title: 'Ôn thẻ đến hạn',
        desc: dueCount > 0
          ? `Ôn ít nhất ${reviewTarget} thẻ (hiện còn ${dueCount} thẻ sắp quên trong sổ)`
          : 'Ôn lại thẻ từ vựng trong sổ để ghi nhớ lâu hơn',
        link: '/review',
        done: todayStats.reviews >= 5 || (dueCount === 0 && todayStats.reviews > 0),
        progress: `${todayStats.reviews}/${reviewTarget} thẻ`,
      },
    {
      key: 'watch' as const,
      title: 'Nghe & xem video',
      desc: 'Xem ít nhất 2 phút video tiếng Anh có phụ đề',
      link: '/explore',
      done: todayStats.watchSeconds >= 120,
      progress: `${Math.floor(todayStats.watchSeconds / 60)}/2 phút`,
    },
    {
      key: 'shadow' as const,
      title: 'Nói đuổi / Chính tả',
      desc: 'Luyện Nói đuổi (Shadowing) hoặc Chép chính tả ít nhất 1 câu phụ đề trong video',
      link: '/explore',
      done: shadowDoneCount > 0,
      progress: `${shadowDoneCount}/1 câu`,
    },
    {
      key: 'speak' as const,
      title: 'Luyện nói lại',
      desc: 'Đặt câu và nói lại ít nhất 1 từ hoặc mẫu câu đang học',
      link: '/speaking',
      done: speakToday > 0,
      progress: `${speakToday}/1 lượt`,
    },
    {
      key: 'fluency' as const,
      title: 'Nói trôi chảy 4/3/2',
      desc: 'Hoàn thành ít nhất 1 phiên nói 3 vòng theo chủ đề IELTS Part 2',
      link: '/fluency',
      done: fluencyToday > 0,
      progress: `${fluencyToday}/1 phiên`,
    },
  ];

  const allTotals = (await get<{ reviews: number; shadow: number; dictation: number }>(
    `SELECT COALESCE(SUM(reviews), 0) AS reviews, COALESCE(SUM(shadow), 0) AS shadow, COALESCE(SUM(dictation), 0) AS dictation
     FROM activity WHERE user_id = ?`,
    userId,
  )) ?? { reviews: 0, shadow: 0, dictation: 0 };
  const unlockedMilestones = [
    vocabStats.total >= 1,
    vocabStats.total >= 50,
    bestStreak >= 7,
    allTotals.reviews >= 100,
    total >= 500,
    allTotals.shadow + allTotals.dictation >= 10,
  ].filter(Boolean).length;

  return {
    xpToday: byDay.get(today) ?? 0,
    xpTotal: total,
    ...levelOf(total),
    streak,
    bestStreak,
    dueCount,
    last7: last14.slice(-7),
    last14,
    todayStats,
    vocabStats,
    dailyGoal: (await getUserSettings(userId)).dailyGoal,
    plan,
    todaySteps,
    wordOfTheDay: await wordOfTheDayOf(today),
    milestonesSummary: { unlocked: unlockedMilestones, total: 6 },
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

async function vocabBreakdownOf(userId: number) {
  const empty = { total: 0, fresh: 0, learning: 0, reviewing: 0, known: 0 };
  if (!(await tableExists('words'))) return empty;
  // state theo FSRS: 0 mới, 1 đang học, 2 ôn tập, 3 học lại
  const row = await get<typeof empty>(
    `SELECT COUNT(*) AS total,
       COUNT(*) FILTER (WHERE known = 0 AND state = 0) AS fresh,
       COUNT(*) FILTER (WHERE known = 0 AND state IN (1, 3)) AS learning,
       COUNT(*) FILTER (WHERE known = 0 AND state = 2) AS reviewing,
       COUNT(*) FILTER (WHERE known = 1) AS known
     FROM words WHERE user_id = ?`,
    userId,
  );
  return { ...empty, ...row };
}

export async function progressSummary(userId: number) {
  const today = localDay();
  const rows = await all<DayRow>(
    `SELECT day, xp, reviews, new_words AS "newWords", practice, watch_seconds AS "watchSeconds", shadow, dictation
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
  const vocab = await vocabBreakdownOf(userId);
  const milestone = (id: string, emoji: string, title: string, desc: string, value: number, target: number) =>
    ({ id, emoji, title, desc, unlocked: value >= target, progress: Math.min(value, target), target });

  return {
    dailyGoal: (await getUserSettings(userId)).dailyGoal,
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
