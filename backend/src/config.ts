import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

export const config = {
  port: Number(process.env.PORT ?? 4000),
  /** Chuỗi kết nối PostgreSQL thật (vd. Railway/Neon/Docker). Để trống ở dev/test sẽ dùng PGlite nhúng (chuẩn PostgreSQL). */
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  /** Thư mục dữ liệu PGlite khi chạy local không có DATABASE_URL; ':memory:' chạy trong RAM (dùng cho test). */
  pgliteDir: process.env.PGLITE_DIR?.trim()
    || (process.env.DB_PATH === ':memory:' || process.env.NODE_TEST_CONTEXT ? ':memory:' : path.join(root, 'data', 'pgdata')),
  tz: process.env.TZ ?? 'Asia/Ho_Chi_Minh',
  isProd: process.env.NODE_ENV === 'production',
  frontendDist: path.resolve(root, '..', 'frontend', 'dist'),
};
