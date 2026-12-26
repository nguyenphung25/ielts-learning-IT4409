import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index.ts';
import { uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp, XP } from '../services/activity.ts';
import { getTranscript, saveUploadedTranscript } from '../services/transcript.ts';
import { CURATED_CHANNELS, FEED_CHIPS, getChannelVideos, getFeed, getVideoMeta, searchVideosPage, thumbOf } from '../services/youtube.ts';

export const videosRouter = Router();

const videoId = z.string().regex(/^[\w-]{11}$/, 'ID video không hợp lệ');

// /videos/search, /videos/feed, /videos/chips phải đứng trước /videos/:id
videosRouter.get('/videos/chips', (_req, res) => {
  res.json({ items: FEED_CHIPS.map(({ key, label }) => ({ key, label })) });
});

videosRouter.get('/videos/feed', async (req, res) => {
  const { chip, cursor } = z.object({
    chip: z.string().max(40).default('all'),
    cursor: z.string().max(40).optional(),
  }).parse(req.query);
  res.json(await getFeed(chip, cursor));
});

videosRouter.get('/videos/search', async (req, res) => {
  const { q, cursor } = z.object({
    q: z.string().trim().min(1, 'Nhập từ khoá').max(200),
    cursor: z.string().max(40).optional(),
  }).parse(req.query);
  res.json(await searchVideosPage(q, cursor));
});

videosRouter.get('/videos/channels', (_req, res) => {
  res.json({ items: CURATED_CHANNELS });
});

videosRouter.get('/videos/channels/:id', async (req, res) => {
  const id = z.string().regex(/^UC[\w-]{22}$/, 'ID kênh không hợp lệ').parse(req.params.id);
  res.json(await getChannelVideos(id));
});

/** Video đã xem (mặc định) hoặc đã lưu (?saved=1) của người đang đăng nhập, mới xem trước */
videosRouter.get('/videos/history', (req, res) => {
  const { saved } = z.object({ saved: z.enum(['0', '1']).optional() }).parse(req.query);
  const rows = all<{
    id: string; title: string; channel: string; thumbnail: string; duration_sec: number;
    last_position: number; last_watched_at: string; saved: number;
  }>(
    `SELECT v.id, v.title, v.channel, v.thumbnail, v.duration_sec, h.last_position, h.last_watched_at, h.saved
     FROM watch_history h JOIN videos v ON v.id = h.video_id
     WHERE h.user_id = ? AND ${saved === '1' ? 'h.saved = 1' : "h.hidden = 0 AND v.title <> ''"}
     ORDER BY h.last_watched_at DESC, h.rowid DESC LIMIT ${saved === '1' ? 100 : 30}`,
    uid(res),
  );
  res.json({
    items: rows.map((r) => ({
      id: r.id, title: r.title, channel: r.channel, thumbnail: r.thumbnail || thumbOf(r.id),
      durationSec: r.duration_sec, lastPosition: r.last_position, lastWatchedAt: r.last_watched_at,
      saved: r.saved === 1,
    })),
  });
});

/** Cùng một dạng dữ liệu cho xem video và tải phụ đề lên */
function videoDetail(userId: number, id: string, sentences: unknown, kind: 'manual' | 'asr') {
  const m = getVideoMeta(id);
  if (!m) throw new HttpError(404, 'Không tìm thấy video');
  const saved = get<{ saved: number }>(
    'SELECT saved FROM watch_history WHERE user_id = ? AND video_id = ?', userId, id,
  )?.saved === 1;
  return {
    video: { id, title: m.title, channel: m.channel, thumbnail: m.thumbnail || thumbOf(id), durationSec: m.duration_sec },
    sentences,
    kind,
    saved,
  };
}

videosRouter.get('/videos/:id', async (req, res) => {
  const id = videoId.parse(req.params.id);
  const t = await getTranscript(id);
  res.json(videoDetail(uid(res), id, t.sentences, t.kind));
});

videosRouter.post('/videos/:id/transcript', (req, res) => {
  const id = videoId.parse(req.params.id);
  const { content } = z.object({
    content: z.string().min(1, 'Chưa có nội dung phụ đề').max(500_000, 'File phụ đề quá lớn'),
  }).parse(req.body);
  const sentences = saveUploadedTranscript(id, content);
  res.json(videoDetail(uid(res), id, sentences, 'manual'));
});

videosRouter.put('/videos/:id/saved', (req, res) => {
  const id = videoId.parse(req.params.id);
  const body = z.object({
    saved: z.boolean(),
    title: z.string().trim().max(300).optional(),
    channel: z.string().trim().max(200).optional(),
    durationSec: z.number().int().min(0).optional(),
  }).parse(req.body);

  // Bảng videos dùng chung: chỉ điền chỗ còn trống, không cho người dùng ghi đè thông tin đã có
  run(
    `INSERT INTO videos (id, title, channel, thumbnail, duration_sec) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = CASE WHEN title = '' THEN excluded.title ELSE title END,
       channel = CASE WHEN channel = '' THEN excluded.channel ELSE channel END,
       thumbnail = CASE WHEN thumbnail = '' THEN excluded.thumbnail ELSE thumbnail END,
       duration_sec = CASE WHEN duration_sec = 0 THEN excluded.duration_sec ELSE duration_sec END`,
    id, body.title ?? '', body.channel ?? '', thumbOf(id), body.durationSec ?? 0,
  );
  // Video chỉ lưu chứ chưa xem: ẩn khỏi lịch sử, để trống mốc xem để không ảnh hưởng tính XP
  run(
    `INSERT INTO watch_history (user_id, video_id, saved, hidden, last_watched_at) VALUES (?, ?, ?, 1, '')
     ON CONFLICT(user_id, video_id) DO UPDATE SET saved = excluded.saved`,
    uid(res), id, body.saved ? 1 : 0,
  );
  res.json({ saved: body.saved });
});

videosRouter.delete('/videos/:id/history', (req, res) => {
  const id = videoId.parse(req.params.id);
  run('UPDATE watch_history SET hidden = 1, last_position = 0 WHERE user_id = ? AND video_id = ?', uid(res), id);
  res.status(204).end();
});

interface NoteRow { id: number; time_sec: number; content: string; created_at: string }
const toNote = (r: NoteRow) => ({ id: r.id, timeSec: r.time_sec, content: r.content, createdAt: r.created_at });

videosRouter.get('/videos/:id/notes', (req, res) => {
  const id = videoId.parse(req.params.id);
  const rows = all<NoteRow>(
    'SELECT id, time_sec, content, created_at FROM video_notes WHERE user_id = ? AND video_id = ? ORDER BY time_sec, id',
    uid(res), id,
  );
  res.json({ items: rows.map(toNote) });
});

videosRouter.post('/videos/:id/notes', (req, res) => {
  const id = videoId.parse(req.params.id);
  const { timeSec, content } = z.object({
    timeSec: z.number().min(0),
    content: z.string().trim().min(1, 'Ghi chú đang trống').max(2000, 'Ghi chú quá dài'),
  }).parse(req.body);
  const { lastInsertRowid } = run(
    'INSERT INTO video_notes (user_id, video_id, time_sec, content) VALUES (?, ?, ?, ?)',
    uid(res), id, timeSec, content,
  );
  const row = get<NoteRow>('SELECT id, time_sec, content, created_at FROM video_notes WHERE id = ?', lastInsertRowid)!;
  res.status(201).json(toNote(row));
});

videosRouter.delete('/videos/:id/notes/:noteId', (req, res) => {
  const id = videoId.parse(req.params.id);
  const noteId = z.coerce.number().int().positive().parse(req.params.noteId);
  const { changes } = run(
    'DELETE FROM video_notes WHERE id = ? AND user_id = ? AND video_id = ?', noteId, uid(res), id,
  );
  if (!changes) throw new HttpError(404, 'Không tìm thấy ghi chú');
  res.status(204).end();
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
       last_watched_at = datetime('now'),
       hidden = 0`,
    u, id, position, credited,
  );

  const minutes = Math.floor((before + credited) / 60) - Math.floor(before / 60);
  const xp = minutes * XP.watchMinute;
  if (credited) addXp(u, xp, 'watch_seconds', credited);
  res.json({ xp });
});
