import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

export const config = {
  port: Number(process.env.PORT ?? 4000),
  dbPath: process.env.DB_PATH ?? path.join(root, 'data', 'app.db'),
  tz: process.env.TZ ?? 'Asia/Ho_Chi_Minh',
  isProd: process.env.NODE_ENV === 'production',
  frontendDist: path.resolve(root, '..', 'frontend', 'dist'),
};
