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

export interface TopicNotebookInput {
  word: string;
  pos: string;
  ipa: string;
  meaningVi: string;
  sentence: string;
  sentenceVi: string;
  source: 'topic';
}

type SaveWord = (userId: number, input: TopicNotebookInput) => { created: boolean };

interface TopicRow {
  id: number;
  slug: string;
  name: string;
  name_vi: string;
  icon: string;
}

interface TopicWordRow {
  id: number;
  word: string;
  pos: string;
  ipa: string;
  meaning_vi: string;
  example: string;
  example_vi: string;
}

export class TopicNotFoundError extends Error {
  readonly status = 404;
}

const seedFile = new URL('../../data/topics.json', import.meta.url);
let dependencies: { db: TopicsDatabase; saveWord: SaveWord } | undefined;

/** Dùng các hàm DB của ứng dụng và saveWord của sổ từ vựng. */
export function configureTopics(db: TopicsDatabase, saveWord: SaveWord) {
  dependencies = { db, saveWord };
}

function getDependencies() {
  if (!dependencies) throw new Error('Dịch vụ chủ đề chưa được kết nối với SQLite và sổ từ');
  return dependencies;
}

/** Nạp dữ liệu sau khi chạy migration, giữ nguyên ID và tiến độ khi nạp lại. */
export function seedTopics(file: string | URL = seedFile) {
  const { db } = getDependencies();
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

function topicOr404(db: TopicsDatabase, slug: string): TopicRow {
  const topic = db.get<TopicRow>('SELECT id, slug, name, name_vi, icon FROM topics WHERE slug = ?', slug);
  if (!topic) throw new TopicNotFoundError('Không có chủ đề này');
  return topic;
}

function topicSummary(topic: TopicRow, wordCount: number, inNotebook: number) {
  return { slug: topic.slug, name: topic.name, nameVi: topic.name_vi, icon: topic.icon, wordCount, inNotebook };
}

export function listTopics(userId: number) {
  const { db } = getDependencies();
  return db.all<TopicRow & { word_count: number; in_notebook: number }>(
    `SELECT t.id, t.slug, t.name, t.name_vi, t.icon,
            COUNT(tw.id) AS word_count,
            SUM(EXISTS(SELECT 1 FROM words w WHERE w.user_id = ? AND tw.word = w.word)) AS in_notebook
     FROM topics t
     LEFT JOIN topic_words tw ON tw.topic_id = t.id
     GROUP BY t.id ORDER BY t.sort_order, t.id`,
    userId,
  ).map((row) => topicSummary(row, row.word_count, row.in_notebook));
}

export function getTopic(userId: number, slug: string) {
  const { db } = getDependencies();
  const topic = topicOr404(db, slug);
  const words = db.all<TopicWordRow & { in_notebook: number; known: 0 | 1 | null }>(
    `SELECT tw.*, EXISTS(SELECT 1 FROM words w WHERE w.user_id = ? AND tw.word = w.word) AS in_notebook, s.known
     FROM topic_words tw
     LEFT JOIN topic_seen s ON s.user_id = ? AND s.topic_word_id = tw.id
     WHERE tw.topic_id = ? ORDER BY tw.id`,
    userId, userId, topic.id,
  );
  return {
    topic: topicSummary(topic, words.length, words.filter(({ in_notebook }) => in_notebook).length),
    words: words.map((word) => ({
      id: word.id,
      word: word.word,
      pos: word.pos,
      ipa: word.ipa,
      meaningVi: word.meaning_vi,
      example: word.example,
      exampleVi: word.example_vi,
      inNotebook: Boolean(word.in_notebook),
      seen: word.known === null ? null : word.known === 1 ? 'known' as const : 'unknown' as const,
    })),
  };
}

/** Danh sách từ để mảng luyện tập tạo bài theo chủ đề. */
export function getTopicWords(slug: string) {
  const { db } = getDependencies();
  const topic = topicOr404(db, slug);
  return db.all<Pick<TopicWordRow, 'word' | 'meaning_vi' | 'ipa' | 'example'>>(
    'SELECT word, meaning_vi, ipa, example FROM topic_words WHERE topic_id = ? ORDER BY id', topic.id,
  ).map((word) => ({ word: word.word, meaningVi: word.meaning_vi, ipa: word.ipa, example: word.example }));
}

export function addToNotebook(userId: number, slug: string, wordIds?: number[]) {
  const { db, saveWord } = getDependencies();
  const topic = topicOr404(db, slug);
  const selected = wordIds && new Set(wordIds);
  const words = db.all<TopicWordRow>('SELECT * FROM topic_words WHERE topic_id = ? ORDER BY id', topic.id);
  let added = 0;

  db.tx(() => {
    for (const word of words) {
      if (selected && !selected.has(word.id)) continue;
      const result = saveWord(userId, {
        word: word.word,
        pos: word.pos,
        ipa: word.ipa,
        meaningVi: word.meaning_vi,
        sentence: word.example,
        sentenceVi: word.example_vi,
        source: 'topic',
      });
      if (result.created) added++;
    }
  });
  return { added };
}

export function markSeen(userId: number, slug: string, topicWordId: number, known: boolean) {
  const { db } = getDependencies();
  const topic = topicOr404(db, slug);
  const result = db.run(
    `INSERT INTO topic_seen (user_id, topic_word_id, known)
     SELECT ?, id, ? FROM topic_words WHERE topic_id = ? AND id = ?
     ON CONFLICT(user_id, topic_word_id) DO UPDATE SET known = excluded.known, seen_at = datetime('now')`,
    userId, known ? 1 : 0, topic.id, topicWordId,
  );
  if (Number(result.changes) === 0) throw new TopicNotFoundError('Không tìm thấy từ trong chủ đề này');
}
