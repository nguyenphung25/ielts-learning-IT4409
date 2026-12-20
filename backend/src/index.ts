import { createApp } from './app.ts';
import { config } from './config.ts';

createApp().listen(config.port, () => console.log(`IELTS Learn đang chạy ở cổng ${config.port}`));
