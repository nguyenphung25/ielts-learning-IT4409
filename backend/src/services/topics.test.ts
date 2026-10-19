import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, test } from 'node:test';
import { topics } from '../db/migrations/topics.ts';
import { addToNotebook, configureTopics, getTopic, getTopicWords, listTopics, markSeen, seedTopics } from './topics.ts';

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

test('nạp lại 10 chủ đề giữ nguyên 400 từ, ID và tiến độ', () => {
  const first = getTopic(user, 'education').words[0];
  markSeen(user, 'education', first.id, true);
  seedTopics();

  assert.equal(listTopics(user).length, 10);
  assert.equal(listTopics(user).reduce((sum, topic) => sum + topic.wordCount, 0), 400);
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
