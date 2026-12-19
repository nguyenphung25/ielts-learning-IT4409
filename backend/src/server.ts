import express, { type ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { run } from './db/index.ts';
import { migrate } from './db/migrate.ts';
import { HttpError } from './lib/errors.ts';
import { practiceRouter } from './routes/practice.ts';
import { reviewRouter } from './routes/review.ts';
import { listTopics } from './services/topics.ts';

migrate();

if (process.env.NODE_ENV !== 'production') {
  run(
    `INSERT OR IGNORE INTO users (id, email, name, password_hash)
     VALUES (1, 'local@example.test', 'Local learner', 'development-only')`,
  );
}

const app = express();
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'production' && !res.locals.userId) {
    res.locals.userId = 1;
  }
  next();
});
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/topics', (_req, res) => res.json({ topics: listTopics() }));
app.use('/api', reviewRouter, practiceRouter);

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ', details: error.issues });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Đã xảy ra lỗi máy chủ' });
};
app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`API đang chạy tại http://localhost:${port}/api`);
});
