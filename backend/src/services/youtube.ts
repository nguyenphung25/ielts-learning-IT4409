import { Innertube } from 'youtubei.js';
import { get, run } from '../db/index.ts';

let ytPromise: Promise<Innertube> | null = null;
let createdAt = 0;

/** Một phiên Innertube dùng chung, làm mới sau 6 giờ */
export function getYt(): Promise<Innertube> {
  if (!ytPromise || Date.now() - createdAt > 6 * 3600_000) {
    createdAt = Date.now();
    ytPromise = Innertube.create({ lang: 'en', location: 'US', retrieve_player: false }).catch((e) => {
      ytPromise = null; // lần sau thử tạo lại
      throw e;
    });
  }
  return ytPromise;
}

export const thumbOf = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

export interface VideoCard {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;
}

// youtubei.js trả về nhiều loại "node" khác nhau → đọc phòng thủ
function toCard(v: any): VideoCard | null {
  const id = v?.video_id ?? v?.id;
  if (typeof id !== 'string' || id.length !== 11) return null;
  return {
    id,
    title: v.title?.toString?.() ?? '',
    channel: v.author?.name ?? '',
    thumbnail: thumbOf(id),
    duration: v.duration?.text ?? '',
  };
}

/** Tìm video, chỉ lấy video có phụ đề */
export async function searchVideos(q: string): Promise<VideoCard[]> {
  const yt = await getYt();
  const res: any = await yt.search(q, { type: 'video', features: ['subtitles'] } as any);
  const cards = ((res.videos ?? res.results ?? []) as any[])
    .map(toCard)
    .filter((c): c is VideoCard => c !== null);
  // Một video có thể xuất hiện nhiều lần trong kết quả
  return [...new Map(cards.map((c) => [c.id, c])).values()];
}

export function saveVideoMeta(v: { id: string; title: string; channel: string; durationSec: number }) {
  run(
    `INSERT INTO videos (id, title, channel, thumbnail, duration_sec) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, channel = excluded.channel, duration_sec = excluded.duration_sec`,
    v.id, v.title, v.channel, thumbOf(v.id), v.durationSec,
  );
}

export function getVideoMeta(id: string) {
  return get<{ id: string; title: string; channel: string; thumbnail: string; duration_sec: number }>(
    'SELECT * FROM videos WHERE id = ?', id,
  );
}
