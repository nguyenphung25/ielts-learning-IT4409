import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('../db/migrate.ts');
const { run } = await import('../db/index.ts');
const { saveWord, listWords, addPhrase, listPhrases, deletePhrase } = await import('./words.ts');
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

const other = Number(
  run("INSERT INTO users (email, name, password_hash) VALUES ('b@b.vn', 'B', 'x')").lastInsertRowid,
);

test('lọc sổ từ theo nguồn, không truyền nguồn thì trả tất cả', () => {
  saveWord(other, { word: 'clip' });
  saveWord(other, { word: 'deck', source: 'topic' });
  saveWord(other, { word: 'hand', source: 'manual' });
  assert.equal(listWords(other, {}).total, 3);
  for (const [source, word] of [['video', 'clip'], ['topic', 'deck'], ['manual', 'hand']] as const) {
    assert.deepEqual(listWords(other, { source }).items.map((item) => item.word), [word]);
  }
});

test('thêm, tìm, xoá mẫu câu và không lộ cho người khác', async () => {
  const saved = await addPhrase(uid, {
    phrase: ' break the ice ', meaningVi: 'phá vỡ sự ngại ngùng', videoId: 'abcdefghijk', videoTime: 12.5,
  });
  assert.equal(saved.phrase, 'break the ice');
  assert.equal(saved.videoTime, 12.5);
  assert.equal(listPhrases(uid, 'ngại').total, 1);
  assert.equal(listPhrases(uid, 'khong-co').total, 0);
  assert.equal(listPhrases(other).total, 0);
  assert.throws(() => deletePhrase(other, saved.id), /Không tìm thấy/);
  deletePhrase(uid, saved.id);
  assert.equal(listPhrases(uid).total, 0);
});

test('mẫu câu thiếu nghĩa được tự dịch', async () => {
  run("INSERT INTO translation_cache (text, result) VALUES ('on the other hand', 'mặt khác')");
  assert.equal((await addPhrase(uid, { phrase: 'on the other hand', meaningVi: '  ' })).meaningVi, 'mặt khác');
});
