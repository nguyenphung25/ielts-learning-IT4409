import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

type SqlValue = number | string;

export interface TopicsDatabase {
  all<T>(sql: string, ...values: SqlValue[]): Promise<T[]>;
  get<T>(sql: string, ...values: SqlValue[]): Promise<T | undefined>;
  run(sql: string, ...values: SqlValue[]): Promise<{ changes: number | bigint }>;
  tx<T>(action: () => Promise<T>): Promise<T>;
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

type SaveWord = (userId: number, input: TopicNotebookInput) => Promise<{ created: boolean }>;

interface TopicRow {
  id: number;
  slug: string;
  name: string;
  name_vi: string;
  icon: string;
  description: string;
  user_id: number | null;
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

export class TopicForbiddenError extends Error {
  readonly status = 403;
}

export class TopicConflictError extends Error {
  readonly status = 409;
}

const seedFile = new URL('../../data/topics.json', import.meta.url);
let dependencies: { db: TopicsDatabase; saveWord: SaveWord } | undefined;

/** Dùng các hàm DB của ứng dụng và saveWord của sổ từ vựng. */
export function configureTopics(db: TopicsDatabase, saveWord: SaveWord) {
  dependencies = { db, saveWord };
}

function getDependencies() {
  if (!dependencies) throw new Error('Dịch vụ chủ đề chưa được kết nối với PostgreSQL và sổ từ');
  return dependencies;
}

/** Nạp dữ liệu sau khi chạy migration, giữ nguyên ID và tiến độ khi nạp lại. */
export async function seedTopics(file: string | URL = seedFile) {
  const { db } = getDependencies();
  const { topics } = JSON.parse(readFileSync(file, 'utf8')) as { topics: SeedTopic[] };

  await db.tx(async () => {
    for (const topic of topics) {
      const row = await db.get<{ id: number }>(
        `INSERT INTO topics (slug, name, name_vi, icon, sort_order) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, name_vi = excluded.name_vi,
           icon = excluded.icon, sort_order = excluded.sort_order
         RETURNING id`,
        topic.slug, topic.name, topic.nameVi, topic.icon, topic.order,
      );
      if (!row) throw new Error(`Không lưu được chủ đề ${topic.slug}`);

      for (const word of topic.words) {
        await db.run(
          `INSERT INTO topic_words (topic_id, word, pos, ipa, meaning_vi, example, example_vi)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(topic_id, word) DO UPDATE SET pos = excluded.pos, ipa = excluded.ipa,
             meaning_vi = excluded.meaning_vi, example = excluded.example, example_vi = excluded.example_vi`,
          row.id, word.word.trim().toLowerCase(), word.pos, word.ipa, word.meaningVi, word.example, word.exampleVi,
        );
      }
    }
  });
}

const TOPIC_COLUMNS = 'id, slug, name, name_vi, icon, description, user_id';

/** Chỉ trả bộ chung hoặc bộ riêng của đúng người dùng; bộ của người khác coi như không tồn tại. */
async function topicOr404(db: TopicsDatabase, slug: string, userId?: number): Promise<TopicRow> {
  const topic = await db.get<TopicRow>(`SELECT ${TOPIC_COLUMNS} FROM topics WHERE slug = ?`, slug);
  if (!topic || (topic.user_id !== null && topic.user_id !== userId)) {
    throw new TopicNotFoundError('Không có chủ đề này');
  }
  return topic;
}

async function ownTopic(db: TopicsDatabase, userId: number, slug: string): Promise<TopicRow> {
  const topic = await topicOr404(db, slug, userId);
  if (topic.user_id !== userId) throw new TopicForbiddenError('Không thể sửa hoặc xoá bộ từ chung');
  return topic;
}

function topicSummary(topic: TopicRow, wordCount: number, inNotebook: number) {
  return {
    slug: topic.slug, name: topic.name, nameVi: topic.name_vi, icon: topic.icon, description: topic.description,
    isCustom: topic.user_id !== null, wordCount, inNotebook,
  };
}

export async function listTopics(userId: number) {
  const { db } = getDependencies();
  const rows = await db.all<TopicRow & { word_count: number; in_notebook: number }>(
    `SELECT t.id, t.slug, t.name, t.name_vi, t.icon, t.description, t.user_id,
            COUNT(tw.id) AS word_count,
            COUNT(tw.id) FILTER (WHERE EXISTS(SELECT 1 FROM words w WHERE w.user_id = ? AND lower(tw.word) = lower(w.word))) AS in_notebook
     FROM topics t
     LEFT JOIN topic_words tw ON tw.topic_id = t.id
     WHERE t.user_id IS NULL OR t.user_id = ?
     GROUP BY t.id ORDER BY (t.user_id IS NOT NULL), t.sort_order, t.id`,
    userId, userId,
  );
  return rows.map((row) => topicSummary(row, row.word_count, row.in_notebook));
}

export async function getTopic(userId: number, slug: string) {
  const { db } = getDependencies();
  const topic = await topicOr404(db, slug, userId);
  const words = await db.all<TopicWordRow & { in_notebook: boolean; known: 0 | 1 | null }>(
    `SELECT tw.*, EXISTS(SELECT 1 FROM words w WHERE w.user_id = ? AND lower(tw.word) = lower(w.word)) AS in_notebook, s.known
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

/** Danh sách từ để mảng luyện tập tạo bài theo chủ đề. Không truyền userId thì chỉ đọc được bộ chung. */
export async function getTopicWords(slug: string, userId?: number) {
  const { db } = getDependencies();
  const topic = await topicOr404(db, slug, userId);
  const rows = await db.all<Pick<TopicWordRow, 'word' | 'meaning_vi' | 'ipa' | 'example'>>(
    'SELECT word, meaning_vi, ipa, example FROM topic_words WHERE topic_id = ? ORDER BY id', topic.id,
  );
  return rows.map((word) => ({ word: word.word, meaningVi: word.meaning_vi, ipa: word.ipa, example: word.example }));
}

export async function addToNotebook(userId: number, slug: string, wordIds?: number[]) {
  const { db, saveWord } = getDependencies();
  const topic = await topicOr404(db, slug, userId);
  const selected = wordIds && new Set(wordIds);
  const words = await db.all<TopicWordRow>('SELECT * FROM topic_words WHERE topic_id = ? ORDER BY id', topic.id);
  let added = 0;

  await db.tx(async () => {
    for (const word of words) {
      if (selected && !selected.has(word.id)) continue;
      const result = await saveWord(userId, {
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

export async function markSeen(userId: number, slug: string, topicWordId: number, known: boolean) {
  const { db } = getDependencies();
  const topic = await topicOr404(db, slug, userId);
  const result = await db.run(
    `INSERT INTO topic_seen (user_id, topic_word_id, known)
     SELECT ?, id, ? FROM topic_words WHERE topic_id = ? AND id = ?
     ON CONFLICT(user_id, topic_word_id) DO UPDATE SET
       known = excluded.known,
       seen_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')`,
    userId, known ? 1 : 0, topic.id, topicWordId,
  );
  if (Number(result.changes) === 0) throw new TopicNotFoundError('Không tìm thấy từ trong chủ đề này');
}

export async function createCustomTopic(userId: number, input: { name: string; description?: string }) {
  const { db } = getDependencies();
  const name = input.name.trim();
  const description = input.description?.trim() ?? '';
  const readable = name.toLowerCase().replaceAll('đ', 'd').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  const slug = ['custom', userId, readable, randomUUID().slice(0, 8)].filter(Boolean).join('-');

  await db.run(
    'INSERT INTO topics (slug, name, icon, user_id, description) VALUES (?, ?, ?, ?, ?)',
    slug, name, '📝', userId, description,
  );
  return topicSummary(await topicOr404(db, slug, userId), 0, 0);
}

export async function deleteCustomTopic(userId: number, slug: string) {
  const { db } = getDependencies();
  const topic = await ownTopic(db, userId, slug);
  await db.run('DELETE FROM topics WHERE id = ? AND user_id = ?', topic.id, userId);
}

export async function addWordToCustomTopic(
  userId: number,
  slug: string,
  input: { word: string; meaningVi: string; ipa?: string; example?: string },
) {
  const { db } = getDependencies();
  const topic = await ownTopic(db, userId, slug);
  const row = await db.get<{ id: number }>(
    `INSERT INTO topic_words (topic_id, word, ipa, meaning_vi, example) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(topic_id, word) DO NOTHING RETURNING id`,
    topic.id, input.word.trim().toLowerCase(), input.ipa?.trim() ?? '', input.meaningVi.trim(), input.example?.trim() ?? '',
  );
  if (!row) throw new TopicConflictError('Từ này đã có trong bộ');
  return { id: row.id };
}

export async function removeWordFromCustomTopic(userId: number, slug: string, wordId: number) {
  const { db } = getDependencies();
  const topic = await ownTopic(db, userId, slug);
  const result = await db.run('DELETE FROM topic_words WHERE id = ? AND topic_id = ?', wordId, topic.id);
  if (Number(result.changes) === 0) throw new TopicNotFoundError('Không tìm thấy từ trong chủ đề này');
}
