export const fluency = [
  {
    id: 'fluency-001',
    sql: `
      CREATE TABLE fluency_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        topic_id TEXT NOT NULL,
        topic_title TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'standard',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_fluency_sessions_user ON fluency_sessions(user_id, id);

      CREATE TABLE fluency_rounds (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL REFERENCES fluency_sessions(id) ON DELETE CASCADE,
        round_no INTEGER NOT NULL CHECK (round_no IN (1, 2, 3)),
        target_sec INTEGER NOT NULL,
        duration_sec REAL NOT NULL,
        word_count INTEGER NOT NULL DEFAULT 0,
        wpm REAL NOT NULL DEFAULT 0,
        filler_count INTEGER NOT NULL DEFAULT 0,
        transcript TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (session_id, round_no)
      );
    `,
  },
];
