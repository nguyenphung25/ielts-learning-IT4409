import type { Migration } from './index.ts';

export const words: Migration[] = [
  {
    id: 'words-001',
    sql: `
      CREATE TABLE words (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        word          TEXT NOT NULL,
        meaning_vi    TEXT NOT NULL DEFAULT '',
        ipa           TEXT NOT NULL DEFAULT '',
        audio         TEXT NOT NULL DEFAULT '',
        pos           TEXT NOT NULL DEFAULT '',
        definition    TEXT NOT NULL DEFAULT '',
        sentence      TEXT NOT NULL DEFAULT '',
        sentence_vi   TEXT NOT NULL DEFAULT '',
        video_id      TEXT,
        video_time    REAL,
        source        TEXT NOT NULL DEFAULT 'video' CHECK (source IN ('video','manual','topic')),
        note          TEXT NOT NULL DEFAULT '',
        known         INTEGER NOT NULL DEFAULT 0,
        created_at    TEXT NOT NULL DEFAULT (datetime('now')),

        -- Cột FSRS (người 4 cập nhật, xem ts-fsrs Card)
        due             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        stability       REAL NOT NULL DEFAULT 0,
        difficulty      REAL NOT NULL DEFAULT 0,
        elapsed_days    INTEGER NOT NULL DEFAULT 0,
        scheduled_days  INTEGER NOT NULL DEFAULT 0,
        learning_steps  INTEGER NOT NULL DEFAULT 0,
        reps            INTEGER NOT NULL DEFAULT 0,
        lapses          INTEGER NOT NULL DEFAULT 0,
        state           INTEGER NOT NULL DEFAULT 0,
        last_review     TEXT,

        UNIQUE (user_id, word)
      );
      CREATE INDEX idx_words_due ON words(user_id, known, due);

      -- Kết quả tra từ điển dùng chung cho mọi người
      CREATE TABLE dictionary_cache (
        word        TEXT PRIMARY KEY,
        data        TEXT NOT NULL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE translation_cache (
        text        TEXT PRIMARY KEY,
        result      TEXT NOT NULL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `,
  },
  {
    id: 'words-002',
    sql: `
      CREATE TABLE phrases (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        phrase      TEXT NOT NULL,
        meaning_vi  TEXT NOT NULL DEFAULT '',
        note        TEXT NOT NULL DEFAULT '',
        sentence    TEXT NOT NULL DEFAULT '',
        video_id    TEXT,
        video_time  REAL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_phrases_user ON phrases(user_id, created_at);
    `,
  },
  {
    // ALTER TABLE không nhận mặc định tính toán, nên due dùng mốc quá khứ cố định: mẫu câu mới đến hạn ngay.
    id: 'words-003',
    sql: `
      ALTER TABLE phrases ADD COLUMN due TEXT NOT NULL DEFAULT '1970-01-01T00:00:00.000Z';
      ALTER TABLE phrases ADD COLUMN stability REAL NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN difficulty REAL NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN elapsed_days INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN scheduled_days INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN learning_steps INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN reps INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN lapses INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN state INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE phrases ADD COLUMN last_review TEXT;
      CREATE INDEX idx_phrases_due ON phrases(user_id, state, due);

      -- Để tính hạn mức mẫu câu mới mỗi ngày
      CREATE TABLE phrase_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        phrase_id INTEGER NOT NULL REFERENCES phrases(id) ON DELETE CASCADE,
        rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 4),
        state_before INTEGER NOT NULL,
        reviewed_at TEXT NOT NULL
      );
      CREATE INDEX idx_phrase_logs_user ON phrase_logs(user_id, state_before, reviewed_at);
    `,
  },
];
