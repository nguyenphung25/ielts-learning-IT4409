import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import { z, ZodError } from 'zod';
import { config } from './config.ts';
import { migrate } from './db/migrate.ts';
import { HttpError } from './lib/errors.ts';
import { api } from './routes/index.ts';

z.config(z.locales.vi());

const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    return res.status(err.status).json(err.code ? { error: err.message, code: err.code } : { error: err.message });
  }
  if (err instanceof ZodError) {
    const message = err.issues[0]?.message;
    return res.status(400).json({ error: message ?? 'Dữ liệu không hợp lệ' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON không hợp lệ' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Dữ liệu quá lớn' });
  console.error(err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
};

export async function createApp() {
  await migrate();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, uniquelocal');
  app.use('/api', express.json({ limit: '1mb' }), api);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Không tìm thấy API' }));

  const index = path.join(config.frontendDist, 'index.html');
  if (existsSync(index)) {
    // Tài sản đã gắn hash (/assets/*) cache dài hạn; index.html luôn no-cache để tránh lệch FE cũ - BE mới sau khi deploy
    app.use('/assets', express.static(path.join(config.frontendDist, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(config.frontendDist, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    }));
    app.get('/{*path}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(index);
    });
  }
  app.use(handleError);
  return app;
}
