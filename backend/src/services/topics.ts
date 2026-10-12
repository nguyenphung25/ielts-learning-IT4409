import { readFileSync } from 'node:fs';

type SqlValue = number | string;

export interface TopicsDatabase {
  all<T>(sql: string, ...values: SqlValue[]): T[];
  get<T>(sql: string, ...values: SqlValue[]): T | undefined;
  run(sql: string, ...values: SqlValue[]): { changes: number | bigint };
  tx(action: () => void): void;
}

interface SeedTopic {
  slug: string;
  name: string;
  nameVi: string;
  icon: string;
  order: number;
  words: { word: string; pos: string; ipa: string; meaningVi: string; example: string; exampleVi: string }[];
}

const seedFile = new URL('../../data/topics.json', import.meta.url);
let database: TopicsDatabase | undefined;

/** Gọi sau khi chạy migration của ứng dụng. */
export function configureTopics(db: TopicsDatabase) {
  database = db;
}

function topicsDb(): TopicsDatabase {
  if (!database) throw new Error('Dịch vụ chủ đề chưa được kết nối với SQLite');
  return database;
}

/** Nạp dữ liệu sau khi chạy migration, giữ nguyên ID và tiến độ khi nạp lại. */
export function seedTopics(file: string | URL = seedFile) {
  const db = topicsDb();
  const { topics } = JSON.parse(readFileSync(file, 'utf8')) as { topics: SeedTopic[] };

  db.tx(() => {
    for (const topic of topics) {
      const row = db.get<{ id: number }>(
        `INSERT INTO topics (slug, name, name_vi, icon, sort_order) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, name_vi = excluded.name_vi,
           icon = excluded.icon, sort_order = excluded.sort_order
         RETURNING id`,
        topic.slug, topic.name, topic.nameVi, topic.icon, topic.order,
      );
      if (!row) throw new Error(`Không lưu được chủ đề ${topic.slug}`);

      for (const word of topic.words) {
        db.run(
          `INSERT INTO topic_words (topic_id, word, pos, ipa, meaning_vi, example, example_vi)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(topic_id, word) DO UPDATE SET pos = excluded.pos, ipa = excluded.ipa,
             meaning_vi = excluded.meaning_vi, example = excluded.example, example_vi = excluded.example_vi`,
          row.id, word.word, word.pos, word.ipa, word.meaningVi, word.example, word.exampleVi,
        );
      }
    }
  });
}
