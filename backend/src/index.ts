import { createApp } from './app.ts';
import { config } from './config.ts';
import { ensureDefaultAdmin, ensureDemoUser } from './services/auth.ts';
import { startPushScheduler } from './services/push.ts';

const app = await createApp();
if (!process.env.NODE_TEST_CONTEXT) {
  const seeded = await ensureDefaultAdmin();
  if (seeded.created) {
    console.log(`[auth] đã tạo tài khoản quản trị riêng: ${seeded.email} (đặt ADMIN_EMAIL / ADMIN_PASSWORD để đổi)`);
  }
  const demo = await ensureDemoUser();
  if (demo.created) {
    console.log(`[auth] đã tạo tài khoản học viên dùng thử: ${demo.email}`);
  }
}

app.listen(config.port, () => {
  console.log(`IELTS Learn đang chạy ở cổng ${config.port}`);
  if (!process.env.NODE_TEST_CONTEXT) startPushScheduler();
});
