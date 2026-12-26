import type { Migration } from './index.ts';

export const placement: Migration[] = [
  {
    id: 'placement-001',
    sql: `
      CREATE TABLE placement_results (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        est_vocab     INTEGER NOT NULL,
        cefr          TEXT NOT NULL,
        band          TEXT NOT NULL,
        real_yes      INTEGER NOT NULL,
        pseudo_yes    INTEGER NOT NULL,
        details_json  TEXT NOT NULL DEFAULT '{}',
        created_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_placement_user ON placement_results (user_id, id);
    `,
  },
];
