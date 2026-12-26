import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run } = await import('../db/index.ts');
const { getVideoDifficulty, tokenize } = await import('./difficulty.ts');

migrate();

const newUser = () => Number(run(
  'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
  `${crypto.randomUUID()}@test.local`,
  'Difficulty',
  'x',
).lastInsertRowid);

function seedVideo(id: string, texts: string[]) {
  run('INSERT INTO videos (id) VALUES (?)', id);
  run(
    "INSERT INTO transcripts (video_id, lang, kind, sentences) VALUES (?, 'en', 'manual', ?)",
    id,
    JSON.stringify(texts.map((text, i) => ({ i, start: i, end: i + 1, text }))),
  );
}

test('tách từ: bỏ từ đệm, chuẩn hoá dạng rút gọn', () => {
  assert.deepEqual(tokenize("Um, I can't — they're here!").map((token) => token.word), ['i', 'can', 'they', 'here']);
});

test('tính độ phủ, từ khó và bỏ qua tên riêng', async () => {
  seedVideo('video000001', ['The people want to go home with Zendaya.', 'The photosynthesis is photosynthesis.']);
  const result = await getVideoDifficulty(newUser(), 'video000001');
  assert.equal(result.videoId, 'video000001');
  assert.equal(result.totalTokens, 12);
  assert.equal(result.userLevel, 'B1');
  assert.deepEqual(result.hardWords, [{ word: 'photosynthesis', count: 2, band: 'Ngoài NGSL', inNotebook: false }]);
  assert.equal(result.knownCoverage, 0.833);
  assert.equal(result.label, 'hard');
  assert.equal(result.level, 'C1');
});

test('từ đã thuộc trong sổ được tính là đã biết, chỉ của đúng người dùng', async () => {
  seedVideo('video000002', ['Photosynthesis is good.']);
  const owner = newUser();
  run('INSERT INTO words (user_id, word, known) VALUES (?, ?, 1)', owner, 'photosynthesis');
  assert.equal((await getVideoDifficulty(owner, 'video000002')).knownCoverage, 1);

  const other = await getVideoDifficulty(newUser(), 'video000002');
  assert.equal(other.hardWords[0].word, 'photosynthesis');
});

test('từ đang học vẫn là từ khó nhưng đánh dấu đã có trong sổ', async () => {
  seedVideo('video000003', ['We study photosynthesis.']);
  const userId = newUser();
  run('INSERT INTO words (user_id, word) VALUES (?, ?)', userId, 'photosynthesis');
  const result = await getVideoDifficulty(userId, 'video000003');
  assert.equal(result.hardWords.find((item) => item.word === 'photosynthesis')?.inNotebook, true);
});
