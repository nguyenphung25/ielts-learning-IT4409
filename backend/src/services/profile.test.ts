import assert from 'node:assert/strict';
import { after, test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { closeDb, get, run } = await import('../db/index.ts');
const { listUpgrades, wordProfile } = await import('./profile.ts');

await migrate();
after(async () => {
  await closeDb();
});

const userId = (await get<{ id: number }>(
  'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?) RETURNING id',
  'profile@test.local',
  'Profile',
  'x',
))!.id;

test('hồ sơ từ: dạng chia đưa về từ gốc, có họ từ và nghĩa offline', async () => {
  const profile = await wordProfile(userId, 'Decided');
  assert.equal(profile.lemma, 'decide');
  assert.ok(profile.family.some((member) => member.word === 'decision'));
  assert.ok(profile.senses.length > 0);
  assert.equal(profile.notebook, null);
});

test('từ không tồn tại hoặc sai định dạng trả lỗi', async () => {
  await assert.rejects(() => wordProfile(userId, 'qzxv'), /Không tìm thấy/);
  await assert.rejects(() => wordProfile(userId, '<script>'), /không hợp lệ/);
});

test('danh sách nâng cấp đánh dấu từ đã có trong sổ', async () => {
  await run('INSERT INTO words (user_id, word) VALUES (?, ?)', userId, 'excellent');
  const good = (await listUpgrades(userId)).find((entry) => entry.basic === 'good');
  assert.equal(good?.upgrades.find((item) => item.word === 'excellent')?.inNotebook, true);
});
