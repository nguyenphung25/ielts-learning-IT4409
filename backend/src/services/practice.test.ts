import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run } = await import('../db/index.ts');
const { buildQuestions, loadItems, makeCloze, shuffle } = await import('./practice.ts');
const { HttpError } = await import('../lib/errors.ts');

migrate();

const items = ['apple', 'banana', 'cherry', 'durian', 'elder'].map((word, index) => ({
  wordId: index + 1,
  word,
  meaningVi: `nghĩa ${word}`,
  ipa: '',
  audio: '',
  sentence: `I like ${word} very much.`,
}));

test('trắc nghiệm có bốn lựa chọn khác nhau và có đáp án', () => {
  for (const question of buildQuestions(items, 'choice', 5)) {
    assert.equal(question.options.length, 4);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.options.includes(question.answer));
  }
});

test('từ đồng nghĩa không lặp lựa chọn và không đủ nghĩa thì trả lỗi rõ', () => {
  const duplicateMeanings = items.map((item, index) => ({
    ...item,
    meaningVi: index < 3 ? 'nghĩa chung' : item.meaningVi,
  }));
  assert.throws(() => buildQuestions(duplicateMeanings, 'choice', 5), /4 nghĩa khác nhau/);
});

test('điền từ thay đúng từ độc lập, không phân biệt hoa thường', () => {
  assert.equal(makeCloze('Apples and an apple.', 'apple'), 'Apples and an ____.');
  assert.equal(makeCloze('An application is ready.', 'app'), null);
  assert.equal(makeCloze('Use (C++) here.', 'C++'), 'Use (____) here.');
  assert.equal(makeCloze('No match here.', 'apple'), null);
});

test('nghe và gõ không cần bốn đáp án nhiễu', () => {
  const [question] = buildQuestions(items.slice(0, 1), 'listen', 1);
  assert.equal(question.mode, 'listen');
  assert.equal(question.prompt, '');
  assert.deepEqual(question.options, []);
  assert.equal(question.answer, 'apple');
});

test('lấy từ trong sổ luôn giới hạn theo user_id', () => {
  const userId = Number(run(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
    `${crypto.randomUUID()}@test.local`,
    'Practice',
    'x',
  ).lastInsertRowid);
  const otherId = Number(run(
    'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
    `${crypto.randomUUID()}@test.local`,
    'Other',
    'x',
  ).lastInsertRowid);
  run('INSERT INTO words (user_id, word, meaning_vi) VALUES (?, ?, ?)', userId, 'apple', 'quả táo');
  run('INSERT INTO words (user_id, word, meaning_vi) VALUES (?, ?, ?)', otherId, 'pear', 'quả lê');

  assert.deepEqual(loadItems(userId, 'notebook').map((item) => item.word), ['apple']);
});

test('sổ trống và nguồn chủ đề chưa được ghép trả lỗi rõ ràng', () => {
  assert.throws(() => buildQuestions([], 'listen', 1), /Chưa có từ vựng/);
  assert.throws(() => loadItems(1, 'topic', 'khong-co'), (error) =>
    error instanceof HttpError && [404, 503].includes(error.status));
});
