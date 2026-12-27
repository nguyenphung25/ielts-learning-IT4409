import { after, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:'; // test chạy trên database tạm, không đụng dữ liệu thật
const { migrate } = await import('../db/migrate.ts');
const { closeDb } = await import('../db/index.ts');
await migrate();
after(async () => {
  await closeDb();
});
const { ensureDefaultAdmin, ensureDemoUser, hashPassword, login, register, verifyPassword } = await import('./auth.ts');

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

test('tài khoản dùng thử từ DEMO_EMAIL/DEMO_PASSWORD được tạo tự động, đã xác thực và lũy đẳng', async () => {
  process.env.DEMO_EMAIL = 'test@gmail.com';
  process.env.DEMO_PASSWORD = 'test123@';
  try {
    const first = await ensureDemoUser();
    assert.equal(first.created, true);
    assert.equal(first.email, 'test@gmail.com');
    const second = await ensureDemoUser();
    assert.equal(second.created, false);
    const logged = await login({ email: 'test@gmail.com', password: 'test123@' });
    assert.equal(logged.role, 'user');
    assert.equal(logged.email, 'test@gmail.com');
  } finally {
    delete process.env.DEMO_EMAIL;
    delete process.env.DEMO_PASSWORD;
  }
});

test('đổi ADMIN_EMAIL/ADMIN_PASSWORD trong env tự đồng bộ tài khoản quản trị', async () => {
  process.env.ADMIN_EMAIL = 'admin@gmail.com';
  process.env.ADMIN_PASSWORD = 'admin123@@';
  try {
    await ensureDefaultAdmin();
    const logged = await login({ email: 'admin@gmail.com', password: 'admin123@@' });
    assert.equal(logged.role, 'admin');
    assert.equal(logged.email, 'admin@gmail.com');
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  }
});
