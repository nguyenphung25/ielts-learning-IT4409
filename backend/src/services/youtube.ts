import crypto from 'node:crypto';
import { Innertube, Log } from 'youtubei.js';
import { get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';

Log.setLevel(Log.Level.NONE);

let ytPromise: Promise<Innertube> | null = null;
let createdAt = 0;

/** Một phiên Innertube dùng chung, làm mới sau 6 giờ */
export function getYt(): Promise<Innertube> {
  if (!ytPromise || Date.now() - createdAt > 6 * 3600_000) {
    createdAt = Date.now();
    ytPromise = Innertube.create({
      lang: 'en',
      location: process.env.YT_LOCATION ?? 'US',
      cookie: process.env.YT_COOKIE || undefined,
      po_token: process.env.YT_PO_TOKEN || undefined,
      retrieve_player: false,
    }).catch((e) => {
      ytPromise = null;
      throw e;
    });
  }
  return ytPromise;
}

export function resetYt() {
  ytPromise = null;
  createdAt = 0;
}

export const thumbOf = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

export interface VideoCard {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;
}

function str(x: unknown): string {
  if (x == null) return '';
  if (typeof x === 'string') return x;
  const s = String((x as { toString(): string }).toString());
  return s && s !== '[object Object]' && s !== 'N/A' ? s : '';
}

function toCard(v: any, fallbackChannel = ''): VideoCard | null {
  const node = v?.type === 'RichItem' ? v.content : v;
  if (!node) return null;
  if (node.type === 'LockupView') return toChannelCard(node, fallbackChannel);
  const id = node.video_id ?? node.id;
  if (typeof id !== 'string' || id.length !== 11) return null;
  const badges: string[] = (node.badges ?? []).map((b: any) => String(b?.label ?? '')).filter(Boolean);
  if (node.is_live || badges.includes('LIVE')) return null;
  const title = str(node.title);
  if (!title) return null;
  const author = str(node.author?.name);
  return {
    id,
    title,
    channel: author || fallbackChannel,
    thumbnail: thumbOf(id),
    duration: str(node.length_text) || str(node.duration?.text),
  };
}

/** Video của kênh có nhiều dạng node: Video/GridVideo cũ hoặc LockupView mới */
export function toChannelCard(node: any, channel: string): VideoCard | null {
  const v = node?.type === 'RichItem' ? node.content : node;
  if (!v) return null;
  if (v.type !== 'LockupView') return toCard(v, channel);
  const id = v.content_id;
  if (v.content_type !== 'VIDEO' || typeof id !== 'string' || id.length !== 11) return null;
  const badges: string[] = (v.content_image?.overlays ?? [])
    .flatMap((o: any) => o.badges ?? [])
    .map((b: any) => str(b.text))
    .filter(Boolean);
  if (badges.some((b) => /live/i.test(b))) return null;
  const duration = badges.find((t) => /^\d+(:\d+)+$/.test(t)) ?? '';
  const title = str(v.metadata?.title);
  if (!title) return null;
  return { id, title, channel, thumbnail: thumbOf(id), duration };
}

export interface Channel {
  id: string;
  key: string;
  name: string;
  handle: string;
  emoji: string;
  description: string;
}

export const CURATED_CHANNELS: Channel[] = [
  { key: 'bbc', id: 'UCHaHD477h-FeBbVh9Sh7syA', name: 'BBC Learning English', handle: '@bbclearningenglish', emoji: '🌍', description: 'Tin tức, từ vựng và ngữ pháp giọng Anh - Anh' },
  { key: 'teded', id: 'UCsooa4yRKGN_zEE8iknghZA', name: 'TED-Ed', handle: '@TEDEd', emoji: '🎓', description: 'Bài học hoạt hình ngắn về khoa học, lịch sử, đời sống' },
  { key: 'voa', id: 'UCKyTokYo0nK2OA-az-sDijA', name: 'VOA Learning English', handle: '@VOALearningEnglish', emoji: '📺', description: 'Tin tức đọc chậm, dễ nghe' },
  { key: 'lucy', id: 'UCz4tgANd4yy8Oe0iXCdSWfA', name: 'English with Lucy', handle: '@EnglishwithLucy', emoji: '🗣️', description: 'Phát âm và từ vựng giọng Anh - Anh' },
  { key: 'ieltsadv', id: 'UCXg7gy4XmPZEGr4kumPNGyQ', name: 'IELTS Advantage', handle: '@ieltsadvantage', emoji: '🎯', description: 'Chiến lược nâng band Writing và Speaking' },
  { key: 'ted', id: 'UCAuUUnT6oDeKwE6v1NGQxug', name: 'TED', handle: '@TED', emoji: '🎤', description: 'Bài nói truyền cảm hứng, hợp luyện Listening học thuật' },
  { key: 'rachel', id: 'UCvn_XCl_mgQmt3sD753zdJA', name: "Rachel's English", handle: '@rachelsenglish', emoji: '🔊', description: 'Luyện phát âm giọng Anh - Mỹ chi tiết' },
  { key: 'ieltsliz', id: 'UCKPpfQUSfHhesyjbskDKSEg', name: 'IELTS Liz', handle: '@ieltsliz', emoji: '📝', description: 'Mẹo và bài mẫu cho bốn kỹ năng IELTS' },
  { key: 'e2', id: 'UCglDIsg_Z9mE2oT9hsrbzFA', name: 'E2 IELTS', handle: '@E2IELTS', emoji: '🏆', description: 'Luyện thi IELTS chuyên sâu theo từng kỹ năng' },
  { key: 'ieltsofficial', id: 'UCcZJFoCjX0S9N4Gcn5tD3SA', name: 'IELTS Official', handle: '@IELTSOfficial', emoji: '✅', description: 'Kênh chính thức hướng dẫn thi IELTS' },
  { key: 'vanessa', id: 'UCxJGMJbjokfnr2-s4_RXPxQ', name: 'Speak English With Vanessa', handle: '@speakenglishwithvanessa', emoji: '💬', description: 'Giao tiếp tiếng Anh tự nhiên hàng ngày' },
  { key: 'mmm', id: 'UCrRiVfHqBIIvSgKmgnSY66g', name: 'mmmEnglish', handle: '@mmmEnglish_Emma', emoji: '🎙️', description: 'Luyện phản xạ nói và phát âm tự nhiên' },
  { key: 'tvseries', id: 'UCKgpamMlm872zkGDcBJHYDg', name: 'Learn English With TV Series', handle: '@LearnEnglishWithTVSeries', emoji: '🎬', description: 'Học tiếng Anh qua phim ảnh và show truyền hình' },
  { key: 'easy', id: 'UCvgLaFuTGGRXl0eyvBRCifA', name: 'Easy English', handle: '@EasyEnglishVideos', emoji: '🚶', description: 'Phỏng vấn người bản xứ ngoài đường phố' },
  { key: 'speeches', id: 'UCLyr-hfWVCKHcZjV5fg3jbw', name: 'English Speeches', handle: '@EnglishSpeeches', emoji: '🏛️', description: 'Các bài diễn thuyết tiếng Anh có phụ đề chuẩn' },
  { key: 'kurz', id: 'UCsXVk37bltHxD1rDPwtNM8Q', name: 'Kurzgesagt', handle: '@kurzgesagt', emoji: '🔬', description: 'Khoa học qua hoạt hình, từ vựng phong phú' },
  { key: 'veritasium', id: 'UCHnyfMqiRRG1u-2MsSQLbXA', name: 'Veritasium', handle: '@veritasium', emoji: '⚡', description: 'Khám phá khoa học và kỹ thuật hấp dẫn' },
];

const byKey = (keys: string[]) => keys.map((k) => CURATED_CHANNELS.find((c) => c.key === k)!.id);

export const FEED_CHIPS: { key: string; label: string; channels?: string[]; query?: string }[] = [
  { key: 'all', label: 'Tất cả', channels: byKey(['bbc', 'teded', 'voa', 'lucy', 'ieltsadv', 'ted', 'easy', 'ieltsliz', 'mmm', 'tvseries']) },
  { key: 'ielts', label: 'IELTS', channels: byKey(['ieltsadv', 'ieltsliz', 'e2', 'ieltsofficial']) },
  { key: 'ted', label: 'TED & TED-Ed', channels: byKey(['ted', 'teded']) },
  { key: 'news', label: 'Tin tức dễ nghe', channels: byKey(['bbc', 'voa']) },
  { key: 'pronunciation', label: 'Phát âm', channels: byKey(['rachel', 'lucy', 'mmm']) },
  { key: 'conversation', label: 'Hội thoại', channels: byKey(['easy', 'vanessa']) },
  { key: 'movies', label: 'Phim & TV', channels: byKey(['tvseries']) },
  { key: 'science', label: 'Khoa học', channels: byKey(['kurz', 'veritasium', 'teded']) },
  { key: 'speeches', label: 'Diễn thuyết', channels: byKey(['speeches', 'ted']) },
  { key: 'podcast', label: 'Podcast', query: 'English podcast for learners intermediate' },
  { key: 'stories', label: 'Truyện kể', query: 'learn English through story level 3' },
  { key: 'interview', label: 'Phỏng vấn', query: 'IELTS speaking mock test band 8' },
];

// ---------- Feed trộn nhiều kênh + phân trang vô hạn ----------

interface FeedPage {
  items: VideoCard[];
  next?: () => Promise<FeedPage>;
}

class MergedFeed {
  sources: { buffer: VideoCard[]; next?: () => Promise<FeedPage>; failed: boolean }[];
  seen = new Set<string>();
  pages: VideoCard[][] = [];
  lock: Promise<unknown> = Promise.resolve();
  pageSize: number;

  constructor(loaders: (() => Promise<FeedPage>)[], pageSize = 24) {
    this.pageSize = pageSize;
    this.sources = loaders.map((l) => ({ buffer: [], next: l, failed: false }));
  }

  get exhausted() {
    return this.sources.every((s) => !s.buffer.length && (!s.next || s.failed));
  }

  async refill() {
    await Promise.all(
      this.sources.map(async (s) => {
        if (s.buffer.length || !s.next || s.failed) return;
        try {
          const page = await s.next();
          s.buffer.push(...page.items);
          s.next = page.next;
        } catch {
          s.failed = true;
        }
      }),
    );
  }

  page(index: number): Promise<VideoCard[]> {
    const runTask = this.lock.then(async () => {
      while (this.pages.length <= index && !this.exhausted) {
        const out: VideoCard[] = [];
        let guard = 0;
        while (out.length < this.pageSize && guard++ < 50) {
          await this.refill();
          if (this.exhausted) break;
          for (const s of this.sources) {
            if (out.length >= this.pageSize) break;
            const item = s.buffer.shift();
            if (item && !this.seen.has(item.id)) {
              this.seen.add(item.id);
              out.push(item);
            }
          }
        }
        if (!out.length) break;
        this.pages.push(out);
      }
      return this.pages[index] ?? [];
    });
    this.lock = runTask.catch(() => undefined);
    return runTask;
  }

  hasPage(index: number) {
    return this.pages.length > index || !this.exhausted;
  }
}

const feedStore = new Map<string, { at: number; feed: MergedFeed }>();
const FEED_TTL = 30 * 60_000;

function pruneFeeds() {
  const now = Date.now();
  for (const [k, v] of feedStore) {
    if (now - v.at > FEED_TTL || feedStore.size > 200) feedStore.delete(k);
  }
}

async function readFeed(feedId: string, feed: MergedFeed, index: number) {
  const items = await feed.page(index);
  const more = items.length > 0 && feed.hasPage(index + 1);
  return { items, cursor: more ? `${feedId}.${index + 1}` : null };
}

async function continueFeed(cursor: string) {
  const [feedId, idx] = cursor.split('.');
  const entry = feedStore.get(feedId);
  if (!entry || Date.now() - entry.at > FEED_TTL) {
    throw new HttpError(410, 'Phiên duyệt đã hết hạn, hãy tải lại trang');
  }
  return readFeed(feedId, entry.feed, Number(idx) || 0);
}

function searchLoader(query: string): () => Promise<FeedPage> {
  const wrap = (res: any): FeedPage => ({
    items: ((res.videos ?? res.results ?? []) as any[])
      .map((n) => toCard(n))
      .filter((c): c is VideoCard => c !== null),
    next: res.has_continuation ? async () => wrap(await res.getContinuation()) : undefined,
  });
  return async () => {
    const yt = await getYt();
    const res: any = await yt.search(query, { type: 'video', features: ['subtitles'] } as any);
    return wrap(res);
  };
}

function channelLoader(channelId: string): () => Promise<FeedPage> {
  const name = CURATED_CHANNELS.find((c) => c.id === channelId)?.name ?? '';
  const extract = (list: any): VideoCard[] => {
    const raw = [...(list.current_tab?.content?.contents ?? []), ...(list.videos ?? [])];
    const cards = raw.map((n) => toChannelCard(n, name)).filter((c): c is VideoCard => c !== null);
    return [...new Map(cards.map((c) => [c.id, c])).values()];
  };
  const wrap = (list: any): FeedPage => ({
    items: extract(list),
    next: list.has_continuation ? async () => wrap(await list.getContinuation()) : undefined,
  });
  return async () => {
    const yt = await getYt();
    const ch: any = await yt.getChannel(channelId);
    return wrap(await ch.getVideos());
  };
}

const chipFeedKeys = new Map<string, { at: number; feedId: string }>();

/** Lấy feed video YouTube theo chip (trộn nhiều kênh), hỗ trợ phân trang vô hạn qua cursor */
export async function getFeed(chipKey = 'all', cursor?: string): Promise<{ items: VideoCard[]; cursor: string | null }> {
  if (cursor) return continueFeed(cursor);
  const chip = FEED_CHIPS.find((c) => c.key === chipKey) ?? FEED_CHIPS[0];
  const cached = chipFeedKeys.get(chip.key);
  if (cached && Date.now() - cached.at < 20 * 60_000) {
    const entry = feedStore.get(cached.feedId);
    if (entry) return readFeed(cached.feedId, entry.feed, 0);
  }
  pruneFeeds();
  const loaders = chip.channels
    ? chip.channels.map((id) => channelLoader(id))
    : [searchLoader(chip.query!)];
  const feedId = crypto.randomBytes(6).toString('hex');
  const feed = new MergedFeed(loaders, 24);
  feedStore.set(feedId, { at: Date.now(), feed });
  chipFeedKeys.set(chip.key, { at: Date.now(), feedId });
  return readFeed(feedId, feed, 0);
}

/** Tìm video có phụ đề, hỗ trợ phân trang qua cursor */
export async function searchVideosPage(q: string, cursor?: string): Promise<{ items: VideoCard[]; cursor: string | null }> {
  if (cursor) return continueFeed(cursor);
  pruneFeeds();
  const feedId = crypto.randomBytes(6).toString('hex');
  const feed = new MergedFeed([searchLoader(q)], 24);
  feedStore.set(feedId, { at: Date.now(), feed });
  return readFeed(feedId, feed, 0);
}

/** Giữ nguyên hàm cũ cho tương thích ngược */
export async function searchVideos(q: string): Promise<VideoCard[]> {
  return (await searchVideosPage(q)).items;
}

export async function saveVideoMeta(v: { id: string; title: string; channel: string; durationSec: number }) {
  await run(
    `INSERT INTO videos (id, title, channel, thumbnail, duration_sec) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, channel = excluded.channel, duration_sec = excluded.duration_sec`,
    v.id, v.title, v.channel, thumbOf(v.id), v.durationSec,
  );
}

export async function getVideoMeta(id: string) {
  return get<{ id: string; title: string; channel: string; thumbnail: string; duration_sec: number }>(
    'SELECT * FROM videos WHERE id = ?', id,
  );
}

export interface ChannelPage {
  channel: Channel & { avatar: string };
  items: VideoCard[];
}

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
