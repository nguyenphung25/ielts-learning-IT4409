import fs from 'node:fs';
import { Router } from 'express';

export const videosRouter = Router();

// Phụ đề mẫu (20 câu đầu bài TED "Inside the Mind of a Master Procrastinator").
const sample = JSON.parse(
  fs.readFileSync(new URL('../data/sample-transcript.json', import.meta.url), 'utf8'),
);

// TẠM: trả phụ đề mẫu cho mọi id để người 3 và người 5 làm song song.
// Ngày 2 thay bằng bản thật (youtubei.js + tách câu).
videosRouter.get('/videos/:id', (_req, res) => {
  res.json(sample);
});
