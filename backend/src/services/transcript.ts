import { get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { parseSrtOrVtt, segmentSentences, wordsFromJson3, type Json3, type Sentence } from './transcript-parse.ts';
import { getYt, saveVideoMeta, thumbOf } from './youtube.ts';

interface Track { lang: string; kind: 'manual' | 'asr'; baseUrl: string }

/** Danh sách phụ đề của video. Client WEB trả link phụ đề cần token nên dùng ANDROID, lỗi thì thử IOS */
async function fetchTracks(videoId: string): Promise<Track[]> {
  const yt = await getYt().catch(() => {
    throw new HttpError(502, 'Không kết nối được YouTube, thử lại sau');
  });
  for (const client of ['ANDROID', 'IOS']) {
    try {
      const info: any = await yt.getBasicInfo(videoId, { client } as any);
      const b = info.basic_info ?? {};
      if (b.title) saveVideoMeta({ id: videoId, title: b.title, channel: b.author ?? '', durationSec: b.duration ?? 0 });
      return (info.captions?.caption_tracks ?? []).map((t: any) => ({
        lang: t.language_code,
        kind: t.kind === 'asr' ? 'asr' : 'manual',
        baseUrl: t.base_url,
      }));
    } catch {
      // thử client tiếp theo
    }
  }
  throw new HttpError(502, 'Không mở được video này (sai link hoặc YouTube đang chặn)');
}

/** Ưu tiên phụ đề tiếng Anh do người làm, sau đó mới tới phụ đề tự động */
function pickTrack(tracks: Track[]): Track | undefined {
  const en = tracks.filter((t) => t.lang === 'en' || t.lang.startsWith('en-'));
  return en.find((t) => t.kind === 'manual') ?? en.find((t) => t.kind === 'asr');
}

async function downloadJson3(baseUrl: string): Promise<Json3> {
  const url = baseUrl.replace(/&fmt=[^&]*/g, '') + '&fmt=json3';
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  // YouTube có lúc trả 200 nhưng thân rỗng (bị chặn) → coi như lỗi tải
  const body = res?.ok ? await res.text() : '';
  if (!body) throw new HttpError(502, 'Không tải được phụ đề từ YouTube');
  return JSON.parse(body) as Json3;
}

/** Phụ đề đã tách câu của video, lấy từ cache nếu đã có */
export async function getTranscript(videoId: string): Promise<{ sentences: Sentence[]; kind: 'manual' | 'asr' }> {
  const cached = get<{ sentences: string; kind: 'manual' | 'asr' }>(
    'SELECT sentences, kind FROM transcripts WHERE video_id = ?', videoId,
  );
  if (cached) return { sentences: JSON.parse(cached.sentences), kind: cached.kind };

  const track = pickTrack(await fetchTracks(videoId));
  if (!track) throw new HttpError(404, 'Video này không có phụ đề tiếng Anh');

  const sentences = segmentSentences(wordsFromJson3(await downloadJson3(track.baseUrl)));
  if (!sentences.length) throw new HttpError(404, 'Phụ đề của video này trống');

  // transcripts có khoá ngoại tới videos — fetchTracks thường đã lưu, phòng khi thiếu
  run('INSERT OR IGNORE INTO videos (id) VALUES (?)', videoId);
  run(
    'INSERT OR REPLACE INTO transcripts (video_id, lang, kind, sentences) VALUES (?, ?, ?, ?)',
    videoId, track.lang, track.kind, JSON.stringify(sentences),
  );
  return { sentences, kind: track.kind };
}

/** Lưu phụ đề người dùng tải lên, thay phụ đề đang cache của video (dùng chung cho mọi người) */
export function saveUploadedTranscript(videoId: string, content: string): Sentence[] {
  const sentences = parseSrtOrVtt(content).map(({ i, start, end, text }) => ({ i, start, end, text }));
  if (!sentences.length) throw new HttpError(400, 'Không đọc được câu nào — hãy kiểm tra định dạng .srt hoặc .vtt');
  run('INSERT OR IGNORE INTO videos (id, thumbnail) VALUES (?, ?)', videoId, thumbOf(videoId));
  run(
    "INSERT OR REPLACE INTO transcripts (video_id, lang, kind, sentences, source) VALUES (?, 'en', 'manual', ?, 'upload')",
    videoId, JSON.stringify(sentences),
  );
  return sentences;
}
