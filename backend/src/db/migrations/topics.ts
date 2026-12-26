export const topics = [
  {
    id: 'topics-001',
    sql: `
      CREATE TABLE topics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        name_vi TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '📚',
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE topic_words (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
        word TEXT NOT NULL COLLATE NOCASE,
        pos TEXT NOT NULL DEFAULT '',
        ipa TEXT NOT NULL DEFAULT '',
        meaning_vi TEXT NOT NULL DEFAULT '',
        example TEXT NOT NULL DEFAULT '',
        example_vi TEXT NOT NULL DEFAULT '',
        UNIQUE (topic_id, word)
      );

      CREATE TABLE topic_seen (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        topic_word_id INTEGER NOT NULL REFERENCES topic_words(id) ON DELETE CASCADE,
        known INTEGER NOT NULL CHECK (known IN (0, 1)),
        seen_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, topic_word_id)
      );
    `,
  },
  {
    // user_id NULL = bộ chung; có giá trị = bộ riêng của người dùng.
    id: 'topics-002',
    sql: `
      ALTER TABLE topics ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE topics ADD COLUMN description TEXT NOT NULL DEFAULT '';
      CREATE INDEX idx_topics_user ON topics(user_id);
    `,
  },
];
