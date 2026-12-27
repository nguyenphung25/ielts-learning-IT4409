import { after, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('../db/migrate.ts');
const { closeDb, get, run } = await import('../db/index.ts');
const { saveWord, listWords, addPhrase, listPhrases, deletePhrase, fillMissingMeanings } = await import('./words.ts');
const { candidates } = await import('./lookup.ts');

await migrate();
after(async () => {
  await closeDb();
});

const uid = (await get<{ id: number }>(
  "INSERT INTO users (email, name, password_hash) VALUES ('a@a.vn', 'A', 'x') RETURNING id",
))!.id;

test('lưu từ lần 2 không tạo bản trùng, không phân biệt hoa thường', async () => {
  assert.equal((await saveWord(uid, { word: 'Paper' })).created, true);
  const again = await saveWord(uid, { word: 'paper ' });
  assert.equal(again.created, false);
  assert.equal(again.word.word, 'paper');
});

test('từ mới có trạng thái "new"', async () => {
  assert.equal((await saveWord(uid, { word: 'essay' })).word.status, 'new');
});

test('đoán dạng gốc của từ', () => {
  assert.ok(candidates('studies').includes('study'));
  assert.ok(candidates('running').includes('run'));
  assert.ok(candidates('papers').includes('paper'));
});

const other = (await get<{ id: number }>(
  "INSERT INTO users (email, name, password_hash) VALUES ('b@b.vn', 'B', 'x') RETURNING id",
))!.id;

test('lọc sổ từ theo nguồn, không truyền nguồn thì trả tất cả', async () => {
  await saveWord(other, { word: 'clip' });
  await saveWord(other, { word: 'deck', source: 'topic' });
  await saveWord(other, { word: 'hand', source: 'manual' });
  assert.equal((await listWords(other, {})).total, 3);
  for (const [source, word] of [['video', 'clip'], ['topic', 'deck'], ['manual', 'hand']] as const) {
    assert.deepEqual((await listWords(other, { source })).items.map((item) => item.word), [word]);
  }
});

test('thêm, tìm, xoá mẫu câu và không lộ cho người khác', async () => {
  const saved = await addPhrase(uid, {
    phrase: ' break the ice ', meaningVi: 'phá vỡ sự ngại ngùng', videoId: 'abcdefghijk', videoTime: 12.5,
  });
  assert.equal(saved.phrase, 'break the ice');
  assert.equal(saved.videoTime, 12.5);
  assert.equal((await listPhrases(uid, 'ngại')).total, 1);
  assert.equal((await listPhrases(uid, 'khong-co')).total, 0);
  assert.equal((await listPhrases(other)).total, 0);
  await assert.rejects(() => deletePhrase(other, saved.id), /Không tìm thấy/);
  await deletePhrase(uid, saved.id);
  assert.equal((await listPhrases(uid)).total, 0);
});

test('mẫu câu thiếu nghĩa được tự dịch', async () => {
  await run("INSERT INTO translation_cache (text, result) VALUES ('on the other hand', 'mặt khác')");
  assert.equal((await addPhrase(uid, { phrase: 'on the other hand', meaningVi: '  ' })).meaningVi, 'mặt khác');
});

test('dịch bù từ lưu thiếu nghĩa, không đè nghĩa có sẵn và không đụng người khác', async () => {
  const learner = (await get<{ id: number }>(
    "INSERT INTO users (email, name, password_hash) VALUES ('c@c.vn', 'C', 'x') RETURNING id",
  ))!.id;
  await run("INSERT INTO translation_cache (text, result) VALUES ('thoughtful', 'chu đáo'), ('gift', 'món quà')");
  await saveWord(learner, { word: 'thoughtful' });
  await saveWord(learner, { word: 'gift', meaningVi: 'quà tặng' });
  await saveWord(other, { word: 'thoughtful' });

  await fillMissingMeanings(learner);
  const meanings = (await listWords(learner, { sort: 'az' })).items.map((item) => item.meaningVi);
  assert.deepEqual(meanings, ['quà tặng', 'chu đáo']);
  assert.equal((await listWords(other, { q: 'thoughtful' })).items[0].meaningVi, '');
});
