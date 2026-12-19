import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run } = await import('../db/index.ts');
const { buildQuestions, loadItems, makeCloze, shuffle } = await import('./practice.ts');

migrate();

const items = ['apple', 'banana', 'cherry', 'durian', 'elder'].map((word, index) => ({
  wordId: index + 1,
  word,
  meaningVi: `nghĩa ${word}`,
  ipa: '',
  audio: '',
  sentence: `I like ${word} very much.`,
}));

test('trắc nghiệm luôn có bốn lựa chọn khác nhau và có đáp án', () => {
  for (const question of buildQuestions(items, 'choice', 5)) {
    assert.equal(question.options.length, 4);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.options.includes(question.answer));
  }
});

test('trùng nghĩa không tạo lựa chọn nhiễu lặp; thiếu nghĩa thì báo lỗi rõ', () => {
  const duplicateMeanings = items.map((item, index) => ({
    ...item,
    meaningVi: index < 3 ? 'nghĩa chung' : item.meaningVi,
  }));
  assert.throws(() => buildQuestions(duplicateMeanings, 'choice', 5), /4 nghĩa khác nhau/);
});

test('điền từ thay đúng từ độc lập, không phân biệt hoa thường hoặc nhầm từ dài hơn', () => {
  assert.equal(makeCloze('Apples and an apple.', 'apple'), 'Apples and an ____.');
  assert.equal(makeCloze('An application is ready.', 'app'), null);
  assert.equal(makeCloze('Use (C++) here.', 'C++'), 'Use (____) here.');
  assert.equal(makeCloze('No match here.', 'apple'), null);
});

test('nghe và gõ có câu trả lời nhưng không có đáp án lựa chọn', () => {
  const [question] = buildQuestions(items, 'listen', 1);
  assert.equal(question.mode, 'listen');
  assert.equal(question.prompt, '');
  assert.deepEqual(question.options, []);
  assert.ok(question.answer);
});

test('trộn không làm mất phần tử và nguồn chủ đề tạo đủ cả ba dạng bài', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4], () => 0).sort(), [1, 2, 3, 4]);
  const ownerId = Number(run(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
    'practice@test.local',
    'Practice',
    'x',
  ).lastInsertRowid);
  const topicItems = loadItems(ownerId, 'topic', 'environment');
  assert.ok(topicItems.length >= 4);
  assert.equal(buildQuestions(topicItems, 'choice', 2).length, 2);
  assert.equal(buildQuestions(topicItems, 'cloze', 2).length, 2);
  assert.equal(buildQuestions(topicItems, 'listen', 2).length, 2);
});

test('sổ trống và câu điền từ thiếu câu mẫu trả lỗi dễ hiểu', () => {
  assert.throws(() => buildQuestions([], 'listen', 1), /Chưa có từ vựng/);
  assert.throws(() => buildQuestions(items.map((item) => ({ ...item, sentence: '' })), 'cloze', 1), /câu ví dụ/);
});
