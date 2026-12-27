import assert from 'node:assert/strict';
import { after, test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { closeDb, get, run } = await import('../db/index.ts');
const { getVideoDifficulty, tokenize } = await import('./difficulty.ts');

await migrate();
after(async () => { await closeDb(); });

const newUser = async () => (await get<{ id: number }>(
  'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?) RETURNING id',
  `${crypto.randomUUID()}@test.local`,
  'Difficulty',
  'x',
))!.id;

async function seedVideo(id: string, texts: string[]) {
  await run('INSERT INTO videos (id) VALUES (?)', id);
  await run(
    "INSERT INTO transcripts (video_id, lang, kind, sentences) VALUES (?, 'en', 'manual', ?)",
    id,
    JSON.stringify(texts.map((text, i) => ({ i, start: i, end: i + 1, text }))),
  );
}

test('tách từ: bỏ từ đệm, chuẩn hoá dạng rút gọn', () => {
  assert.deepEqual(tokenize("Um, I can't — they're here!").map((token) => token.word), ['i', 'can', 'they', 'here']);
});

test('tính độ phủ, từ khó và bỏ qua tên riêng', async () => {
  await seedVideo('video000001', ['The people want to go home with Zendaya.', 'The photosynthesis is photosynthesis.']);
  const result = await getVideoDifficulty(await newUser(), 'video000001');
  assert.equal(result.videoId, 'video000001');
  assert.equal(result.totalTokens, 12);
  assert.equal(result.userLevel, 'B1');
  assert.deepEqual(result.hardWords, [{ word: 'photosynthesis', count: 2, band: 'Ngoài NGSL', inNotebook: false }]);
  assert.equal(result.knownCoverage, 0.833);
  assert.equal(result.label, 'hard');
  assert.equal(result.level, 'C1');
});

test('từ đã thuộc trong sổ được tính là đã biết, chỉ của đúng người dùng', async () => {
  await seedVideo('video000002', ['Photosynthesis is good.']);
  const owner = await newUser();
  await run('INSERT INTO words (user_id, word, known) VALUES (?, ?, 1)', owner, 'photosynthesis');
  assert.equal((await getVideoDifficulty(owner, 'video000002')).knownCoverage, 1);

  const other = await getVideoDifficulty(await newUser(), 'video000002');
  assert.equal(other.hardWords[0].word, 'photosynthesis');
});

test('từ đang học vẫn là từ khó nhưng đánh dấu đã có trong sổ', async () => {
  await seedVideo('video000003', ['We study photosynthesis.']);
  const userId = await newUser();
  await run('INSERT INTO words (user_id, word) VALUES (?, ?)', userId, 'photosynthesis');
  const result = await getVideoDifficulty(userId, 'video000003');
  assert.equal(result.hardWords.find((item) => item.word === 'photosynthesis')?.inNotebook, true);
});
