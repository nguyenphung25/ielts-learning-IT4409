import type { Migration } from './index.ts';

export const review: Migration[] = [
  {
    id: 'review-001',
    sql: `
      CREATE TABLE review_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
        rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 4),
        state_before INTEGER NOT NULL,
        stability REAL NOT NULL,
        difficulty REAL NOT NULL,
        scheduled_days INTEGER NOT NULL,
        reviewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE INDEX idx_review_logs_user_time ON review_logs(user_id, reviewed_at);
      CREATE INDEX idx_review_logs_user_new ON review_logs(user_id, state_before, reviewed_at);
    `,
  },
  {
    id: 'review-002',
    sql: `
      ALTER TABLE review_logs ADD COLUMN prev_state_json TEXT;
    `,
  },
];
