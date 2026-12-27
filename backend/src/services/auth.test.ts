import { after, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:'; // test chạy trên database tạm, không đụng dữ liệu thật
const { migrate } = await import('../db/migrate.ts');
const { closeDb } = await import('../db/index.ts');
await migrate();
after(async () => {
  await closeDb();
});
const { ensureDefaultAdmin, hashPassword, register, verifyPassword } = await import('./auth.ts');

test('băm rồi kiểm tra đúng mật khẩu', async () => {
  const h = await hashPassword('matkhau123');
  assert.equal(await verifyPassword('matkhau123', h), true);
  assert.equal(await verifyPassword('sai', h), false);
});

test('hai lần băm cùng mật khẩu cho kết quả khác nhau (vì salt ngẫu nhiên)', async () => {
  assert.notEqual(await hashPassword('x'), await hashPassword('x'));
});

test('tài khoản quản trị riêng được tạo tự động và người đăng ký mới luôn là học viên', async () => {
  const seeded = await ensureDefaultAdmin();
  assert.equal(seeded.created, true);
  const again = await ensureDefaultAdmin();
  assert.equal(again.created, false);
  const student = await register({ name: 'Học viên', email: 'student@example.com', password: 'password123' });
  assert.equal(student.role, 'user');
});
