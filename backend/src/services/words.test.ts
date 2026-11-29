import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('../db/migrate.ts');
const { run } = await import('../db/index.ts');
const { saveWord } = await import('./words.ts');
const { candidates } = await import('./lookup.ts');

migrate();
const uid = Number(
  run("INSERT INTO users (email, name, password_hash) VALUES ('a@a.vn', 'A', 'x')").lastInsertRowid,
);

test('lưu từ lần 2 không tạo bản trùng, không phân biệt hoa thường', () => {
  assert.equal(saveWord(uid, { word: 'Paper' }).created, true);
  const again = saveWord(uid, { word: 'paper ' });
  assert.equal(again.created, false);
  assert.equal(again.word.word, 'paper');
});

test('từ mới có trạng thái "new"', () => {
  assert.equal(saveWord(uid, { word: 'essay' }).word.status, 'new');
});

test('đoán dạng gốc của từ', () => {
  assert.ok(candidates('studies').includes('study'));
  assert.ok(candidates('running').includes('run'));
  assert.ok(candidates('papers').includes('paper'));
});
