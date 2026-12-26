import type { Migration } from './index.ts';

export const speaking: Migration[] = [
  {
    id: 'speaking-001',
    sql: `
      CREATE TABLE speaking_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        target_type TEXT NOT NULL,
        target_text TEXT NOT NULL,
        spoken TEXT NOT NULL,
        matched INTEGER NOT NULL,
        score REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_speaking_attempts_user ON speaking_attempts(user_id, id);
    `,
  },
];
