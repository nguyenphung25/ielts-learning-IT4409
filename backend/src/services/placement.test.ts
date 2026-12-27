import assert from 'node:assert/strict';
import { after, test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { closeDb, get } = await import('../db/index.ts');
const { createTest, lastResult, scoreAnswers, submitResult } = await import('./placement.ts');
const { PSEUDOWORDS } = await import('../data/pseudowords.ts');

await migrate();
after(async () => {
  await closeDb();
});

const newUser = async () => (await get<{ id: number }>(
  'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?) RETURNING id',
  `${crypto.randomUUID()}@test.local`,
  'Placement',
  'x',
))!.id;

const pseudo = new Set(PSEUDOWORDS);

test('đề gồm 40 từ thật và 12 từ giả, không trùng', async () => {
  const { items } = await createTest();
  assert.equal(items.length, 52);
  assert.equal(new Set(items).size, 52);
  assert.equal(items.filter((word) => pseudo.has(word)).length, 12);
});

test('biết hết từ thật, không nhận từ giả thì đạt C1 và lưu riêng theo người dùng', async () => {
  const userId = await newUser();
  const { items } = await createTest();
  const result = await submitResult(userId, items.map((word) => ({ word, known: !pseudo.has(word) })));
  assert.equal(result.cefr, 'C1');
  assert.equal(result.estVocab, 7800);
  assert.equal(result.falseAlarm, 0);
  assert.equal(result.warning, null);
  assert.deepEqual(result.bands.map((band) => band.total), [8, 8, 8, 8, 8]);
  assert.deepEqual(await lastResult(userId), result);
  assert.equal(await lastResult(await newUser()), null);
});

test('chọn "Biết" cho mọi từ kể cả từ giả thì bị trừ hết và cảnh báo', async () => {
  const { items } = await createTest();
  const result = await submitResult(await newUser(), items.map((word) => ({ word, known: true })));
  assert.equal(result.estVocab, 0);
  assert.equal(result.cefr, 'A1');
  assert.ok(result.warning);
});

test('hiệu chỉnh đoán mò theo tỉ lệ từ giả', () => {
  const answers = [
    ...[true, true, true, false].map((known) => ({ band: 'b1' as const, known })),
    ...[true, false].map((known) => ({ band: 'pseudo' as const, known })),
  ];
  assert.equal(scoreAnswers(answers).bands[0].corrected, 0.5);
});

test('câu trả lời không thuộc đề bị từ chối', async () => {
  const answers = Array.from({ length: 12 }, (_, index) => ({ word: `zz${index}`, known: true }));
  await assert.rejects(async () => submitResult(await newUser(), answers), /không khớp/);
});
