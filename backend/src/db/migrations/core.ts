import type { Migration } from './index.ts';

export const core: Migration[] = [
  {
    id: 'core-001',
    sql: `
      CREATE TABLE users (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        email         TEXT NOT NULL UNIQUE,
        name          TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
        created_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE sessions (
        token_hash  TEXT PRIMARY KEY,           -- lưu băm SHA-256 của token, không lưu token gốc
        user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at  TEXT NOT NULL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_sessions_user ON sessions(user_id);

      -- Mỗi người, mỗi ngày một dòng: XP và số lượng từng hoạt động
      CREATE TABLE activity (
        user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day            TEXT NOT NULL,           -- 'YYYY-MM-DD' theo giờ Việt Nam
        xp             INTEGER NOT NULL DEFAULT 0,
        reviews        INTEGER NOT NULL DEFAULT 0,
        new_words      INTEGER NOT NULL DEFAULT 0,
        practice       INTEGER NOT NULL DEFAULT 0,
        watch_seconds  INTEGER NOT NULL DEFAULT 0,
        shadow         INTEGER NOT NULL DEFAULT 0,
        dictation      INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day)
      );

      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      INSERT INTO settings (key, value) VALUES ('allow_registration', 'true');
    `,
  },
  {
    id: 'core-002',
    sql: `
      CREATE TABLE user_settings (
        user_id      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        daily_goal   INTEGER NOT NULL DEFAULT 50,
        new_per_day  INTEGER NOT NULL DEFAULT 10,
        tts_rate     REAL NOT NULL DEFAULT 1.0,
        auto_pause   INTEGER NOT NULL DEFAULT 0
      );
    `,
  },
  {
    id: 'core-003',
    sql: `
      -- Tài khoản cũ và admin mặc định giữ email_verified = 1 để không bị khoá
      ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1;

      -- Mã OTP 6 số cho xác thực email đăng ký và quên mật khẩu (lưu băm SHA-256)
      CREATE TABLE auth_otps (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        purpose    TEXT NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
        code_hash  TEXT NOT NULL,
        attempts   INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_auth_otps_user_purpose ON auth_otps (user_id, purpose);
    `,
  },
];
