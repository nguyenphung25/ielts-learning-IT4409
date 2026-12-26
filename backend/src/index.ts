import { createApp } from './app.ts';
import { config } from './config.ts';
import { startPushScheduler } from './services/push.ts';

createApp().listen(config.port, () => {
  console.log(`IELTS Learn đang chạy ở cổng ${config.port}`);
  if (!process.env.NODE_TEST_CONTEXT) startPushScheduler();
});
