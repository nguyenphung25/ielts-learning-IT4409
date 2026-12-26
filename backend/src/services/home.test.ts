import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';
const { levelOf, streakOf, homeSummary } = await import('./home.ts');
const { addDays, localDay } = await import('../lib/time.ts');
const { run } = await import('../db/index.ts');
const { migrate } = await import('../db/migrate.ts');
const { addXp } = await import('./activity.ts');

test('mốc lên cấp ở 100 XP và 300 XP', () => {
  assert.deepEqual(levelOf(99), { level: 1, current: 99, needed: 100 });
  assert.deepEqual(levelOf(100), { level: 2, current: 0, needed: 200 });
  assert.deepEqual(levelOf(300), { level: 3, current: 0, needed: 300 });
});

test('chuỗi ngày qua giao thừa, hôm nay chưa học và đứt quãng', () => {
  const days = new Set(['2025-12-29', '2025-12-31', '2026-01-01', '2026-01-02']);
  assert.equal(streakOf(days, '2026-01-02'), 3);
  assert.equal(streakOf(days, '2026-01-03'), 3);
  assert.equal(streakOf(days, '2026-01-04'), 0);
  assert.equal(streakOf(new Set(), '2026-01-01'), 0);
});

test('trang chủ chỉ tính dữ liệu của người dùng hiện tại và điền đủ bảy ngày', () => {
  migrate();
  run("INSERT INTO users (email, name, password_hash) VALUES ('a@example.org','A','x'),('b@example.org','B','x')");
  const today = localDay();
  run('INSERT INTO activity (user_id, day, xp) VALUES (1, ?, 105)', addDays(today, -7));
  addXp(1, 4);
  addXp(2, 50);
  const summary = homeSummary(1);
  assert.equal(summary.xpTotal, 109);
  assert.equal(summary.xpToday, 4);
  assert.equal(summary.streak, 1);
  assert.equal(summary.last7[0].day, addDays(today, -6));
  assert.deepEqual(summary.last7.map((day) => day.xp), [0, 0, 0, 0, 0, 0, 4]);
});

test('trả về 14 ngày XP, 7 ngày cuối khớp last7 và mục tiêu ngày', () => {
  const summary = homeSummary(1);
  const today = localDay();
  assert.equal(summary.last14.length, 14);
  assert.equal(summary.last14[0].day, addDays(today, -13));
  assert.equal(summary.last14[6].xp, 105);
  assert.deepEqual(summary.last7, summary.last14.slice(7));
  assert.equal(summary.dailyGoal, 50);
});

test('người dùng chưa học gì có số liệu bằng 0 và chưa xong bước nào', () => {
  run("INSERT INTO users (email, name, password_hash) VALUES ('c@example.org','C','x')");
  const summary = homeSummary(3);
  assert.deepEqual(summary.todayStats, { reviews: 0, newWords: 0, practice: 0, watchSeconds: 0, shadow: 0, dictation: 0 });
  assert.deepEqual(summary.vocabStats, { total: 0, known: 0, learning: 0, fresh: 0 });
  assert.deepEqual(summary.plan.map((step) => [step.id, step.done]), [['review', false], ['video', false], ['practice', false]]);
});

test('thống kê từ vựng phân loại đúng và chỉ của người dùng hiện tại', () => {
  const add = (user: number, word: string, known: number, state: number) =>
    run('INSERT INTO words (user_id, word, known, state) VALUES (?, ?, ?, ?)', user, word, known, state);
  add(3, 'alpha', 1, 2);
  add(3, 'beta', 0, 2);
  add(3, 'gamma', 0, 0);
  add(3, 'delta', 0, 0);
  add(2, 'other', 0, 0);
  assert.deepEqual(homeSummary(3).vocabStats, { total: 4, known: 1, learning: 1, fresh: 2 });
});

test('lộ trình hôm nay hoàn thành theo hoạt động thật', () => {
  const done = () => homeSummary(3).plan.map((step) => step.done);
  addXp(3, 2, 'reviews', 4);
  addXp(3, 1, 'watch_seconds', 119);
  addXp(3, 3, 'new_words', 2);
  // Còn thẻ đến hạn nên 4 lượt ôn chưa đủ
  assert.deepEqual(done(), [false, false, false]);
  addXp(3, 2, 'reviews');
  addXp(3, 1, 'watch_seconds');
  addXp(3, 3, 'new_words');
  assert.deepEqual(done(), [true, true, true]);
  assert.deepEqual(homeSummary(3).todayStats,
    { reviews: 5, newWords: 3, practice: 0, watchSeconds: 120, shadow: 0, dictation: 0 });
});

test('hết thẻ đến hạn, shadowing và luyện tập cũng được tính', () => {
  run("INSERT INTO users (email, name, password_hash) VALUES ('d@example.org','D','x')");
  addXp(4, 2, 'reviews');
  addXp(4, 3, 'shadow');
  addXp(4, 3, 'practice');
  assert.deepEqual(homeSummary(4).plan.map((step) => step.done), [true, true, true]);
});

test('tiến độ: tổng hợp 30 ngày, heatmap, từ vựng, cột mốc và chỉ của mình', async () => {
  const { progressSummary } = await import('./home.ts');
  run("INSERT INTO users (email, name, password_hash) VALUES ('e@example.org','E','x')");
  const today = localDay();
  const empty = progressSummary(5);
  assert.equal(empty.xpTotal, 0);
  assert.equal(empty.bestStreak, 0);
  assert.equal(empty.milestones.some((m) => m.unlocked), false);

  // Chuỗi cũ 7 ngày, đã đứt
  for (let i = 40; i < 47; i++) run('INSERT INTO activity (user_id, day, xp) VALUES (5, ?, 10)', addDays(today, -i));
  addXp(5, 500, 'reviews', 100);
  addXp(5, 0, 'watch_seconds', 150);
  run("INSERT INTO words (user_id, word, state) VALUES (5, 'a', 0), (5, 'b', 1), (5, 'c', 2), (5, 'd', 3)");
  run("INSERT INTO words (user_id, word, known) VALUES (5, 'e', 1)");

  const p = progressSummary(5);
  assert.equal(p.xpTotal, 570);
  assert.equal(p.streak, 1);
  assert.equal(p.bestStreak, 7);
  assert.equal(p.last30.length, 30);
  assert.deepEqual([p.last30[29].day, p.last30[29].xp, p.last30[29].reviews], [today, 500, 100]);
  assert.equal(p.heatmap.length, 84);
  assert.equal(p.heatmap[83 - 40].xp, 10);
  assert.equal(p.totals.watchMinutes, 2);
  assert.deepEqual(p.vocab, { total: 5, fresh: 1, learning: 2, reviewing: 1, known: 1 });
  assert.deepEqual(p.milestones.filter((m) => m.unlocked).map((m) => m.id),
    ['first-word', 'streak-7', 'reviews-100', 'xp-500']);
});

test('mục tiêu ngày lấy theo cài đặt riêng', async () => {
  const { progressSummary } = await import('./home.ts');
  const { updateUserSettings } = await import('./settings.ts');
  updateUserSettings(5, { dailyGoal: 80 });
  assert.equal(homeSummary(5).dailyGoal, 80);
  assert.equal(progressSummary(5).dailyGoal, 80);
  assert.equal(homeSummary(1).dailyGoal, 50);
});
