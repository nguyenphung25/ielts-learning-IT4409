import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:'; // test chạy trên database tạm, không đụng dữ liệu thật
const { hashPassword, verifyPassword } = await import('./auth.ts');

test('băm rồi kiểm tra đúng mật khẩu', async () => {
  const h = await hashPassword('matkhau123');
  assert.equal(await verifyPassword('matkhau123', h), true);
  assert.equal(await verifyPassword('sai', h), false);
});

test('hai lần băm cùng mật khẩu cho kết quả khác nhau (vì salt ngẫu nhiên)', async () => {
  assert.notEqual(await hashPassword('x'), await hashPassword('x'));
});
