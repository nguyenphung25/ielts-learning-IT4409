import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { toPgSql } from '../db/index.ts';
import { topics } from '../db/migrations/topics.ts';
import {
  addToNotebook, addWordToCustomTopic, configureTopics, createCustomTopic, deleteCustomTopic, getTopic,
  getTopicWords, listTopics, markSeen, removeWordFromCustomTopic, seedTopics, TopicConflictError,
  TopicForbiddenError, TopicNotFoundError,
} from './topics.ts';

let connection: PGlite;
let runner: Pick<PGlite, 'query' | 'exec'>;
const user = 1;

before(async () => {
  connection = new PGlite(undefined, {
    parsers: {
      20: (v: string) => Number(v),
      1700: (v: string) => Number(v),
    },
  });
  await connection.waitReady;
  runner = connection;

  await connection.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    CREATE TABLE words (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      word TEXT NOT NULL,
      source TEXT NOT NULL,
      PRIMARY KEY (user_id, word)
    );
  `);
  for (const migration of topics) await connection.exec(migration.sql);

  configureTopics({
    async all<T>(sql: string, ...args: (number | string)[]) {
      return (await runner.query<T>(toPgSql(sql), args)).rows;
    },
    async get<T>(sql: string, ...args: (number | string)[]) {
      return (await runner.query<T>(toPgSql(sql), args)).rows[0];
    },
    async run(sql, ...args) {
      const res = await runner.query(toPgSql(sql), args);
      return { changes: res.affectedRows ?? res.rows.length };
    },
    async tx<T>(action: () => Promise<T>): Promise<T> {
      return connection.transaction(async (txRunner) => {
        const prev = runner;
        runner = txRunner;
        try {
          return await action();
        } finally {
          runner = prev;
        }
      });
    },
  }, async (userId, input) => {
    const res = await runner.query<{ word: string }>(
      toPgSql('INSERT INTO words (user_id, word, source) VALUES (?, ?, ?) ON CONFLICT (user_id, word) DO NOTHING RETURNING word'),
      [userId, input.word.toLowerCase().trim(), input.source],
    );
    return { created: res.rows.length === 1 };
  });
});

beforeEach(async () => {
  await connection.exec('TRUNCATE TABLE users, topics RESTART IDENTITY CASCADE');
  await connection.exec('INSERT INTO users VALUES (1), (2)');
  await seedTopics();
});

after(async () => {
  await connection.close();
});

test('nạp lại 26 chủ đề giữ nguyên 1040 từ, ID và tiến độ', async () => {
  const first = (await getTopic(user, 'education')).words[0];
  await markSeen(user, 'education', first.id, true);
  await seedTopics();

  const all = await listTopics(user);
  assert.equal(all.length, 26);
  assert.equal(new Set(all.map((topic) => topic.slug)).size, 26);
  assert.equal(all.reduce((sum, topic) => sum + topic.wordCount, 0), 1040);
  assert.ok(all.every((topic) => !topic.isCustom));
  assert.ok((await getTopicWords('fashion')).every((word) => word.word && word.meaningVi && word.ipa && word.example));
  assert.deepEqual((await getTopic(user, 'education')).words[0], { ...first, seen: 'known' });
  assert.equal((await getTopic(2, 'education')).words[0].seen, null);
});

test('thêm từng từ sau đó thêm cả chủ đề, thêm lại không tạo trùng', async () => {
  const first = (await getTopic(user, 'education')).words[0];
  assert.equal((await addToNotebook(user, 'education', [])).added, 0);
  assert.equal((await addToNotebook(user, 'education', [first.id, first.id])).added, 1);
  assert.equal((await addToNotebook(user, 'education')).added, 39);
  assert.equal((await addToNotebook(user, 'education')).added, 0);
  assert.equal((await listTopics(user))[0].inNotebook, 40);
  assert.equal((await listTopics(2))[0].inNotebook, 0);
  const savedRow = (await connection.query<{ source: string }>(
    toPgSql('SELECT source FROM words WHERE word = ?'),
    [first.word],
  )).rows[0];
  assert.equal(savedRow?.source, 'topic');
});

test('đánh dấu chỉ nhận từ thuộc đúng chủ đề và có thể cập nhật đáp án', async () => {
  const first = (await getTopic(user, 'education')).words[0];
  await assert.rejects(() => markSeen(user, 'health', first.id, true), /Không tìm thấy từ/);
  await markSeen(user, 'education', first.id, true);
  await markSeen(user, 'education', first.id, false);
  assert.equal((await getTopic(user, 'education')).words[0].seen, 'unknown');
});

test('getTopicWords trả từ, IPA, nghĩa và ví dụ cho mảng luyện tập', async () => {
  const words = await getTopicWords('education');
  assert.equal(words.length, 40);
  assert.ok(words.every((word) => word.word && word.meaningVi && word.ipa && word.example));
  await assert.rejects(() => getTopicWords('chua-ton-tai'), /Không có chủ đề/);
});

test('tạo bộ từ riêng, thêm và xoá từ, học rồi xoá cả bộ', async () => {
  const topic = await createCustomTopic(user, { name: 'Đồ dùng học tập', description: ' Của tôi ' });
  assert.match(topic.slug, /^custom-1-do-dung-hoc-tap-[0-9a-f]{8}$/);
  assert.equal(topic.isCustom, true);
  assert.equal(topic.description, 'Của tôi');
  assert.notEqual((await createCustomTopic(user, { name: 'Đồ dùng học tập' })).slug, topic.slug);
  assert.match((await createCustomTopic(user, { name: '!!!'.repeat(20) })).slug, /^custom-1-[0-9a-f]{8}$/);

  const { id } = await addWordToCustomTopic(user, topic.slug, { word: ' Ruler ', meaningVi: 'thước kẻ' });
  await assert.rejects(
    () => addWordToCustomTopic(user, topic.slug, { word: 'ruler', meaningVi: 'x' }),
    TopicConflictError,
  );
  assert.equal((await getTopic(user, topic.slug)).words[0].word, 'ruler');
  assert.equal((await getTopicWords(topic.slug, user)).length, 1);
  await markSeen(user, topic.slug, id, false);
  assert.equal((await addToNotebook(user, topic.slug)).added, 1);

  await seedTopics();
  assert.equal((await getTopic(user, topic.slug)).words.length, 1);

  await removeWordFromCustomTopic(user, topic.slug, id);
  await assert.rejects(() => removeWordFromCustomTopic(user, topic.slug, id), TopicNotFoundError);
  await deleteCustomTopic(user, topic.slug);
  await assert.rejects(() => getTopic(user, topic.slug), TopicNotFoundError);
});

test('bộ từ riêng không lộ cho người khác và không sửa được bộ chung', async () => {
  const { slug } = await createCustomTopic(user, { name: 'Bí mật' });
  const { id } = await addWordToCustomTopic(user, slug, { word: 'secret', meaningVi: 'bí mật' });

  assert.ok(!(await listTopics(2)).some((topic) => topic.slug === slug));
  assert.equal((await listTopics(user)).at(-1)?.slug, slug);
  for (const action of [
    () => getTopic(2, slug),
    () => getTopicWords(slug),
    () => getTopicWords(slug, 2),
    () => addToNotebook(2, slug),
    () => markSeen(2, slug, id, true),
    () => addWordToCustomTopic(2, slug, { word: 'x', meaningVi: 'y' }),
    () => removeWordFromCustomTopic(2, slug, id),
    () => deleteCustomTopic(2, slug),
  ]) await assert.rejects(action, TopicNotFoundError);

  const shared = (await getTopic(user, 'education')).words[0];
  await assert.rejects(() => deleteCustomTopic(user, 'education'), TopicForbiddenError);
  await assert.rejects(() => addWordToCustomTopic(user, 'education', { word: 'x', meaningVi: 'y' }), TopicForbiddenError);
  await assert.rejects(() => removeWordFromCustomTopic(user, 'education', shared.id), TopicForbiddenError);
  await assert.rejects(() => removeWordFromCustomTopic(user, slug, shared.id), TopicNotFoundError);
});
