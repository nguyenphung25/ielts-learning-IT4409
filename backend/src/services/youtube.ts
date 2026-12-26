import { Innertube } from 'youtubei.js';
import { get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';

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

export interface Channel {
  id: string;
  name: string;
  handle: string;
  emoji: string;
  description: string;
}

export const CURATED_CHANNELS: Channel[] = [
  { id: 'UCHaHD477h-FeBbVh9Sh7syA', name: 'BBC Learning English', handle: '@bbclearningenglish', emoji: '🌍', description: 'Tin tức, từ vựng và ngữ pháp giọng Anh - Anh' },
  { id: 'UCsooa4yRKGN_zEE8iknghZA', name: 'TED-Ed', handle: '@TEDEd', emoji: '🎓', description: 'Bài học hoạt hình ngắn về khoa học, lịch sử, đời sống' },
  { id: 'UCAuUUnT6oDeKwE6v1NGQxug', name: 'TED', handle: '@TED', emoji: '🎤', description: 'Bài nói truyền cảm hứng, hợp luyện Listening học thuật' },
  { id: 'UCz4tgANd4yy8Oe0iXCdSWfA', name: 'English with Lucy', handle: '@EnglishwithLucy', emoji: '🗣️', description: 'Phát âm và từ vựng giọng Anh - Anh' },
  { id: 'UCKPpfQUSfHhesyjbskDKSEg', name: 'IELTS Liz', handle: '@ieltsliz', emoji: '📝', description: 'Mẹo và bài mẫu cho bốn kỹ năng IELTS' },
  { id: 'UCXg7gy4XmPZEGr4kumPNGyQ', name: 'IELTS Advantage', handle: '@ieltsadvantage', emoji: '🎯', description: 'Chiến lược nâng band Writing và Speaking' },
  { id: 'UCKyTokYo0nK2OA-az-sDijA', name: 'VOA Learning English', handle: '@VOALearningEnglish', emoji: '📺', description: 'Tin tức đọc chậm, dễ nghe' },
  { id: 'UCsXVk37bltHxD1rDPwtNM8Q', name: 'Kurzgesagt', handle: '@kurzgesagt', emoji: '🔬', description: 'Khoa học qua hoạt hình, từ vựng phong phú' },
];

/** Video của kênh có nhiều dạng node: Video/GridVideo cũ hoặc LockupView mới */
export function toChannelCard(node: any, channel: string): VideoCard | null {
  const v = node?.type === 'RichItem' ? node.content : node;
  if (v?.type !== 'LockupView') {
    const card = toCard(v);
    return card && { ...card, channel: card.channel && card.channel !== 'N/A' ? card.channel : channel };
  }
  const id = v.content_id;
  if (v.content_type !== 'VIDEO' || typeof id !== 'string' || id.length !== 11) return null;
  const duration = (v.content_image?.overlays ?? [])
    .flatMap((o: any) => o.badges ?? [])
    .map((b: any) => String(b.text ?? ''))
    .find((t: string) => /^\d+(:\d+)+$/.test(t)) ?? '';
  return { id, title: v.metadata?.title?.toString() ?? '', channel, thumbnail: thumbOf(id), duration };
}

export interface ChannelPage {
  channel: Channel & { avatar: string };
  items: VideoCard[];
}

// Chỉ nhận kênh tuyển chọn nên cache không phình quá số kênh
const channelCache = new Map<string, { at: number; page: ChannelPage }>();

export async function getChannelVideos(channelId: string): Promise<ChannelPage> {
  const channel = CURATED_CHANNELS.find((c) => c.id === channelId);
  if (!channel) throw new HttpError(404, 'Không tìm thấy kênh');
  const cached = channelCache.get(channelId);
  if (cached && Date.now() - cached.at < 30 * 60_000) return cached.page;

  try {
    const yt = await getYt();
    const ch: any = await yt.getChannel(channelId);
    const list: any = await ch.getVideos();
    const cards = (nodes: any[]) =>
      nodes.map((n) => toChannelCard(n, channel.name)).filter((c): c is VideoCard => c !== null);
    let items = cards([...(list.current_tab?.content?.contents ?? [])]);
    if (!items.length) items = cards([...(list.videos ?? [])]);
    const page = { channel: { ...channel, avatar: ch.metadata?.avatar?.[0]?.url ?? '' }, items };
    if (items.length) channelCache.set(channelId, { at: Date.now(), page });
    return page;
  } catch {
    throw new HttpError(502, 'Không tải được video của kênh, thử lại sau');
  }
}
