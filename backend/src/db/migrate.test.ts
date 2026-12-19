import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { db, get } = await import('./index.ts');
const { migrate } = await import('./migrate.ts');

test('thêm cột FSRS và lịch sử vào bảng words đã tồn tại', () => {
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE words (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      word TEXT NOT NULL,
      meaning_vi TEXT NOT NULL DEFAULT '',
      definition TEXT NOT NULL DEFAULT '',
      ipa TEXT NOT NULL DEFAULT '',
      audio TEXT NOT NULL DEFAULT '',
      sentence TEXT NOT NULL DEFAULT '',
      known INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT '2026-12-01T00:00:00.000Z'
    );
    INSERT INTO users (id, email, name, password_hash) VALUES (1, 'legacy@test.local', 'Legacy', 'x');
    INSERT INTO words (id, user_id, word) VALUES (1, 1, 'legacy');
  `);

  migrate();

  const columns = new Set(
    db.prepare('PRAGMA table_info(words)').all().map((column) => String(column.name)),
  );
  const word = get<{ due: string; state: number; stability: number }>(
    'SELECT due, state, stability FROM words WHERE id = 1',
  );
  const logTable = get<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'review_logs'",
  );

  for (const column of [
    'due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days',
    'learning_steps', 'reps', 'lapses', 'state', 'last_review',
  ]) assert.ok(columns.has(column), `missing ${column}`);
  assert.ok(word?.due);
  assert.equal(word?.state, 0);
  assert.equal(word?.stability, 0);
  assert.equal(logTable?.name, 'review_logs');

  const countBefore = get<{ n: number }>('SELECT COUNT(*) AS n FROM schema_migrations')?.n;
  migrate();
  assert.equal(get<{ n: number }>('SELECT COUNT(*) AS n FROM schema_migrations')?.n, countBefore);
  assert.equal(get<{ id: number }>('SELECT id FROM words WHERE id = 1')?.id, 1);
});
