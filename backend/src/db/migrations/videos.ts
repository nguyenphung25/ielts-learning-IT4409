import type { Migration } from './index.ts';

// Bảng của mảng video. Kiểu Migration khai báo trong ./index.ts.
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
  {
    id: 'videos-002',
    sql: `
      ALTER TABLE watch_history ADD COLUMN saved INTEGER NOT NULL DEFAULT 0;
      -- Xoá khỏi lịch sử chỉ ẩn dòng: giữ watch_seconds và mốc thời gian dùng để chống cày XP
      ALTER TABLE watch_history ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;
      -- 'youtube' hoặc 'upload' (người dùng tải file .srt/.vtt lên)
      ALTER TABLE transcripts ADD COLUMN source TEXT NOT NULL DEFAULT 'youtube';

      -- Ghi chú theo mốc thời gian, riêng của từng người
      CREATE TABLE video_notes (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        video_id    TEXT NOT NULL,
        time_sec    REAL NOT NULL DEFAULT 0,
        content     TEXT NOT NULL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_video_notes_user ON video_notes (user_id, video_id, time_sec);
    `,
  },
];
