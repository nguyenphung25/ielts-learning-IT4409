import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, test } from 'node:test';
import { topics } from '../db/migrations/topics.ts';
import {
  addToNotebook, addWordToCustomTopic, configureTopics, createCustomTopic, deleteCustomTopic, getTopic,
  getTopicWords, listTopics, markSeen, removeWordFromCustomTopic, seedTopics, TopicConflictError,
  TopicForbiddenError, TopicNotFoundError,
} from './topics.ts';

let connection: DatabaseSync;
const user = 1;

beforeEach(() => {
  connection = new DatabaseSync(':memory:');
  connection.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    INSERT INTO users VALUES (1), (2);
    CREATE TABLE words (
      user_id INTEGER NOT NULL REFERENCES users(id), word TEXT NOT NULL, source TEXT NOT NULL,
      PRIMARY KEY (user_id, word)
    );
  `);
  for (const migration of topics) connection.exec(migration.sql);

  configureTopics({
    all: <T>(sql: string, ...args: (number | string)[]) => connection.prepare(sql).all(...args) as T[],
    get: <T>(sql: string, ...args: (number | string)[]) => connection.prepare(sql).get(...args) as T | undefined,
    run: (sql, ...args) => connection.prepare(sql).run(...args),
    tx(action) {
      connection.exec('BEGIN');
      try {
        action();
        connection.exec('COMMIT');
      } catch (error) {
        connection.exec('ROLLBACK');
        throw error;
      }
    },
  }, (userId, input) => ({
    created: connection.prepare('INSERT OR IGNORE INTO words (user_id, word, source) VALUES (?, ?, ?)')
      .run(userId, input.word, input.source).changes === 1,
  }));

  seedTopics();
});

afterEach(() => connection.close());

test('nạp lại 26 chủ đề giữ nguyên 1040 từ, ID và tiến độ', () => {
  const first = getTopic(user, 'education').words[0];
  markSeen(user, 'education', first.id, true);
  seedTopics();

  const all = listTopics(user);
  assert.equal(all.length, 26);
  assert.equal(new Set(all.map((topic) => topic.slug)).size, 26);
  assert.equal(all.reduce((sum, topic) => sum + topic.wordCount, 0), 1040);
  assert.ok(all.every((topic) => !topic.isCustom));
  assert.ok(getTopicWords('fashion').every((word) => word.word && word.meaningVi && word.ipa && word.example));
  assert.deepEqual(getTopic(user, 'education').words[0], { ...first, seen: 'known' });
  assert.equal(getTopic(2, 'education').words[0].seen, null);
});

test('thêm từng từ sau đó thêm cả chủ đề, thêm lại không tạo trùng', () => {
  const first = getTopic(user, 'education').words[0];
  assert.equal(addToNotebook(user, 'education', []).added, 0);
  assert.equal(addToNotebook(user, 'education', [first.id, first.id]).added, 1);
  assert.equal(addToNotebook(user, 'education').added, 39);
  assert.equal(addToNotebook(user, 'education').added, 0);
  assert.equal(listTopics(user)[0].inNotebook, 40);
  assert.equal(listTopics(2)[0].inNotebook, 0);
  assert.equal(connection.prepare('SELECT source FROM words WHERE word = ?').get(first.word)?.source, 'topic');
});

test('đánh dấu chỉ nhận từ thuộc đúng chủ đề và có thể cập nhật đáp án', () => {
  const first = getTopic(user, 'education').words[0];
  assert.throws(() => markSeen(user, 'health', first.id, true), /Không tìm thấy từ/);
  markSeen(user, 'education', first.id, true);
  markSeen(user, 'education', first.id, false);
  assert.equal(getTopic(user, 'education').words[0].seen, 'unknown');
});

test('getTopicWords trả từ, IPA, nghĩa và ví dụ cho mảng luyện tập', () => {
  const words = getTopicWords('education');
  assert.equal(words.length, 40);
  assert.ok(words.every((word) => word.word && word.meaningVi && word.ipa && word.example));
  assert.throws(() => getTopicWords('chua-ton-tai'), /Không có chủ đề/);
});

test('tạo bộ từ riêng, thêm và xoá từ, học rồi xoá cả bộ', () => {
  const topic = createCustomTopic(user, { name: 'Đồ dùng học tập', description: ' Của tôi ' });
  assert.match(topic.slug, /^custom-1-do-dung-hoc-tap-[0-9a-f]{8}$/);
  assert.equal(topic.isCustom, true);
  assert.equal(topic.description, 'Của tôi');
  assert.notEqual(createCustomTopic(user, { name: 'Đồ dùng học tập' }).slug, topic.slug);
  assert.match(createCustomTopic(user, { name: '!!!'.repeat(20) }).slug, /^custom-1-[0-9a-f]{8}$/);

  const { id } = addWordToCustomTopic(user, topic.slug, { word: ' Ruler ', meaningVi: 'thước kẻ' });
  assert.throws(() => addWordToCustomTopic(user, topic.slug, { word: 'ruler', meaningVi: 'x' }), TopicConflictError);
  assert.equal(getTopic(user, topic.slug).words[0].word, 'ruler');
  assert.equal(getTopicWords(topic.slug, user).length, 1);
  markSeen(user, topic.slug, id, false);
  assert.equal(addToNotebook(user, topic.slug).added, 1);

  seedTopics();
  assert.equal(getTopic(user, topic.slug).words.length, 1);

  removeWordFromCustomTopic(user, topic.slug, id);
  assert.throws(() => removeWordFromCustomTopic(user, topic.slug, id), TopicNotFoundError);
  deleteCustomTopic(user, topic.slug);
  assert.throws(() => getTopic(user, topic.slug), TopicNotFoundError);
});

test('bộ từ riêng không lộ cho người khác và không sửa được bộ chung', () => {
  const { slug } = createCustomTopic(user, { name: 'Bí mật' });
  const { id } = addWordToCustomTopic(user, slug, { word: 'secret', meaningVi: 'bí mật' });

  assert.ok(!listTopics(2).some((topic) => topic.slug === slug));
  assert.equal(listTopics(user).at(-1)?.slug, slug);
  for (const action of [
    () => getTopic(2, slug),
    () => getTopicWords(slug),
    () => getTopicWords(slug, 2),
    () => addToNotebook(2, slug),
    () => markSeen(2, slug, id, true),
    () => addWordToCustomTopic(2, slug, { word: 'x', meaningVi: 'y' }),
    () => removeWordFromCustomTopic(2, slug, id),
    () => deleteCustomTopic(2, slug),
  ]) assert.throws(action, TopicNotFoundError);

  const shared = getTopic(user, 'education').words[0];
  assert.throws(() => deleteCustomTopic(user, 'education'), TopicForbiddenError);
  assert.throws(() => addWordToCustomTopic(user, 'education', { word: 'x', meaningVi: 'y' }), TopicForbiddenError);
  assert.throws(() => removeWordFromCustomTopic(user, 'education', shared.id), TopicForbiddenError);
  assert.throws(() => removeWordFromCustomTopic(user, slug, shared.id), TopicNotFoundError);
});
