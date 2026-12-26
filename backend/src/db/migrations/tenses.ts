import type { Migration } from './index.ts';

export const tenses: Migration[] = [
  {
    id: 'tenses-001',
    sql: `
      CREATE TABLE tense_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        ok INTEGER NOT NULL,
        user_answer TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_tense_attempts_user ON tense_attempts(user_id, id);

      CREATE TABLE tense_writings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        prompt_id TEXT NOT NULL,
        text TEXT NOT NULL,
        analysis_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_tense_writings_user ON tense_writings(user_id, id);

      CREATE TABLE tense_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `,
  },
];
