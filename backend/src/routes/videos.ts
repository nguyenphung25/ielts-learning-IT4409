import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index.ts';
import { uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp, XP } from '../services/activity.ts';
import { getTranscript } from '../services/transcript.ts';
import { getVideoMeta, searchVideos } from '../services/youtube.ts';

export const videosRouter = Router();

const videoId = z.string().regex(/^[\w-]{11}$/, 'ID video không hợp lệ');

// /videos/search phải đứng trước /videos/:id, nếu không "search" bị hiểu là một id
videosRouter.get('/videos/search', async (req, res) => {
  const { q } = z.object({ q: z.string().trim().min(1, 'Nhập từ khoá').max(200) }).parse(req.query);
  res.json({ items: await searchVideos(q) });
});

/** Video đã xem của người đang đăng nhập, mới xem trước */
videosRouter.get('/videos/history', (_req, res) => {
  const rows = all<{
    id: string; title: string; channel: string; thumbnail: string; duration_sec: number;
    last_position: number; last_watched_at: string;
  }>(
    `SELECT v.id, v.title, v.channel, v.thumbnail, v.duration_sec, h.last_position, h.last_watched_at
     FROM watch_history h JOIN videos v ON v.id = h.video_id
     WHERE h.user_id = ? AND v.title <> ''
     ORDER BY h.last_watched_at DESC LIMIT 30`,
    uid(res),
  );
  res.json({
    items: rows.map((r) => ({
      id: r.id, title: r.title, channel: r.channel, thumbnail: r.thumbnail, durationSec: r.duration_sec,
      lastPosition: r.last_position, lastWatchedAt: r.last_watched_at,
    })),
  });
});

videosRouter.get('/videos/:id', async (req, res) => {
  const id = videoId.parse(req.params.id);
  const t = await getTranscript(id);
  const m = getVideoMeta(id);
  if (!m) throw new HttpError(404, 'Không tìm thấy video');
  res.json({
    video: { id, title: m.title, channel: m.channel, thumbnail: m.thumbnail, durationSec: m.duration_sec },
    sentences: t.sentences,
    kind: t.kind,
  });
});

/** Gửi mỗi 30 giây khi đang phát: cộng thời gian xem, đủ mỗi phút được 1 XP */
videosRouter.post('/videos/:id/progress', (req, res) => {
  const id = videoId.parse(req.params.id);
  const { position, seconds } = z.object({
    position: z.number().min(0),
    seconds: z.number().int().min(0).max(60), // chặn gửi số lớn để ăn gian XP
  }).parse(req.body);
  const u = uid(res);

  // Chống gửi tiến độ giả: không cộng nhiều hơn thời gian thực đã trôi qua kể từ lần gửi trước
  // (tính trên mọi video của người này, nên mở nhiều tab hay gọi liên tục cũng không cày được XP)
  const ago = get<{ ago: number | null }>(
    `SELECT (julianday('now') - julianday(MAX(last_watched_at))) * 86400 AS ago
     FROM watch_history WHERE user_id = ?`, u,
  )?.ago;
  const credited = ago == null ? seconds : Math.max(0, Math.min(seconds, Math.floor(ago) + 2));

  const before = get<{ watch_seconds: number }>(
    'SELECT watch_seconds FROM watch_history WHERE user_id = ? AND video_id = ?', u, id,
  )?.watch_seconds ?? 0;

  // watch_history có khoá ngoại tới videos
  run('INSERT OR IGNORE INTO videos (id) VALUES (?)', id);
  run(
    `INSERT INTO watch_history (user_id, video_id, last_position, watch_seconds) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, video_id) DO UPDATE SET
       last_position = excluded.last_position,
       watch_seconds = watch_seconds + excluded.watch_seconds,
       last_watched_at = datetime('now')`,
    u, id, position, credited,
  );

  const minutes = Math.floor((before + credited) / 60) - Math.floor(before / 60);
  const xp = minutes * XP.watchMinute;
  if (credited) addXp(u, xp, 'watch_seconds', credited);
  res.json({ xp });
});
