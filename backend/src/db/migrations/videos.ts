import type { Migration } from './index.ts';

// Bảng của mảng video (người 2). Kiểu Migration do người 1 khai báo trong ./index.ts.
export const videos: Migration[] = [
  {
    id: 'videos-001',
    sql: `
      -- Thông tin video, dùng chung cho mọi người dùng (cache)
      CREATE TABLE videos (
        id            TEXT PRIMARY KEY,          -- id YouTube 11 ký tự
        title         TEXT NOT NULL DEFAULT '',
        channel       TEXT NOT NULL DEFAULT '',
        thumbnail     TEXT NOT NULL DEFAULT '',
        duration_sec  INTEGER NOT NULL DEFAULT 0,
        created_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );

      -- Phụ đề đã tách câu, lưu dạng JSON để khỏi gọi YouTube lại
      CREATE TABLE transcripts (
        video_id    TEXT PRIMARY KEY REFERENCES videos(id) ON DELETE CASCADE,
        lang        TEXT NOT NULL,
        kind        TEXT NOT NULL CHECK (kind IN ('manual','asr')),
        sentences   TEXT NOT NULL,               -- JSON: Sentence[]
        fetched_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      -- Lịch sử xem của từng người
      CREATE TABLE watch_history (
        user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        video_id         TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
        last_position    REAL NOT NULL DEFAULT 0,
        watch_seconds    INTEGER NOT NULL DEFAULT 0,
        last_watched_at  TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, video_id)
      );
    `,
  },
];
