import { get, run, db } from './index.ts';
import { review } from './migrations/review.ts';

function ensureFsrsColumns(): void {
  const existing = new Set(allWordColumns());
  const columns = [
    ['due', "TEXT NOT NULL DEFAULT ''"],
    ['stability', 'REAL NOT NULL DEFAULT 0'],
    ['difficulty', 'REAL NOT NULL DEFAULT 0'],
    ['elapsed_days', 'INTEGER NOT NULL DEFAULT 0'],
    ['scheduled_days', 'INTEGER NOT NULL DEFAULT 0'],
    ['learning_steps', 'INTEGER NOT NULL DEFAULT 0'],
    ['reps', 'INTEGER NOT NULL DEFAULT 0'],
    ['lapses', 'INTEGER NOT NULL DEFAULT 0'],
    ['state', 'INTEGER NOT NULL DEFAULT 0 CHECK (state BETWEEN 0 AND 3)'],
    ['last_review', 'TEXT'],
  ] as const;
  for (const [name, definition] of columns) {
    if (!existing.has(name)) db.exec(`ALTER TABLE words ADD COLUMN ${name} ${definition}`);
  }
  db.exec(
    `UPDATE words SET due = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE due IS NULL OR due = ''`,
  );
}

function allWordColumns(): string[] {
  return db.prepare('PRAGMA table_info(words)').all().map((column) => String(column.name));
}

export function migrate(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      word TEXT NOT NULL,
      meaning_vi TEXT NOT NULL DEFAULT '',
      definition TEXT NOT NULL DEFAULT '',
      ipa TEXT NOT NULL DEFAULT '',
      audio TEXT NOT NULL DEFAULT '',
      sentence TEXT NOT NULL DEFAULT '',
      known INTEGER NOT NULL DEFAULT 0 CHECK (known IN (0, 1)),
      due TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      stability REAL NOT NULL DEFAULT 0,
      difficulty REAL NOT NULL DEFAULT 0,
      elapsed_days INTEGER NOT NULL DEFAULT 0,
      scheduled_days INTEGER NOT NULL DEFAULT 0,
      learning_steps INTEGER NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      state INTEGER NOT NULL DEFAULT 0 CHECK (state BETWEEN 0 AND 3),
      last_review TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS user_activity (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      xp INTEGER NOT NULL DEFAULT 0,
      review_count INTEGER NOT NULL DEFAULT 0,
      practice_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day)
    );
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
  `);

  ensureFsrsColumns();
  db.exec('CREATE INDEX IF NOT EXISTS idx_words_user_due ON words(user_id, known, state, due)');

  for (const migration of review) {
    if (get<{ id: string }>('SELECT id FROM schema_migrations WHERE id = ?', migration.id)) continue;
    db.exec(migration.sql);
    run('INSERT INTO schema_migrations (id) VALUES (?)', migration.id);
  }
}
