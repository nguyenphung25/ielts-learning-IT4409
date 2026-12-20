import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('../db/migrate.ts');
const { get, run } = await import('../db/index.ts');
const { XP, addXp } = await import('./activity.ts');

test('cộng XP và thời lượng xem đúng ngày theo giờ Việt Nam', () => {
  migrate();
  run("INSERT INTO users (email, name, password_hash) VALUES ('a@example.org', 'A', 'x')");
  const before = new Date('2026-12-01T16:59:59Z');
  const after = new Date('2026-12-01T17:00:00Z');
  addXp(1, 0, 'watch_seconds', 30, before);
  addXp(1, XP.watchMinute, 'watch_seconds', 30, before);
  addXp(1, XP.review, 'reviews', 1, after);
  const row = get<{ xp: number; watch_seconds: number }>("SELECT * FROM activity WHERE day = '2026-12-01'");
  assert.equal(row?.xp, 1);
  assert.equal(row.watch_seconds, 60);
  assert.equal(get<{ xp: number }>("SELECT xp FROM activity WHERE day = '2026-12-02'")?.xp, 2);
});
