import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { migrate } = await import('../db/migrate.ts');
const { run } = await import('../db/index.ts');
const { listUpgrades, wordProfile } = await import('./profile.ts');

migrate();

const userId = Number(run(
  'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
  'profile@test.local',
  'Profile',
  'x',
).lastInsertRowid);

test('hồ sơ từ: dạng chia đưa về từ gốc, có họ từ và nghĩa offline', () => {
  const profile = wordProfile(userId, 'Decided');
  assert.equal(profile.lemma, 'decide');
  assert.ok(profile.family.some((member) => member.word === 'decision'));
  assert.ok(profile.senses.length > 0);
  assert.equal(profile.notebook, null);
});

test('từ không tồn tại hoặc sai định dạng trả lỗi', () => {
  assert.throws(() => wordProfile(userId, 'qzxv'), /Không tìm thấy/);
  assert.throws(() => wordProfile(userId, '<script>'), /không hợp lệ/);
});

test('danh sách nâng cấp đánh dấu từ đã có trong sổ', () => {
  run('INSERT INTO words (user_id, word) VALUES (?, ?)', userId, 'excellent');
  const good = listUpgrades(userId).find((entry) => entry.basic === 'good');
  assert.equal(good?.upgrades.find((item) => item.word === 'excellent')?.inNotebook, true);
});
