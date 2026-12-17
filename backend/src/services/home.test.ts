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
