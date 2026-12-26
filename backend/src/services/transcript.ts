import { get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { parseSrtOrVtt, segmentSentences, wordsFromJson3, type Json3, type Sentence } from './transcript-parse.ts';
import { getYt, resetYt, saveVideoMeta, thumbOf } from './youtube.ts';

interface Track { lang: string; kind: 'manual' | 'asr'; baseUrl: string }

const CLIENTS = ['ANDROID', 'IOS', 'ANDROID_VR'] as const;

/** Ưu tiên phụ đề tiếng Anh do người làm (ưu tiên đúng mã 'en'), sau đó mới tới phụ đề tự động */
function pickTrack(tracks: Track[]): Track | undefined {
  const en = tracks.filter((t) => t.lang === 'en' || t.lang.startsWith('en-'));
  return (
    en.find((t) => t.kind === 'manual' && t.lang === 'en') ??
    en.find((t) => t.kind === 'manual') ??
    en.find((t) => t.kind === 'asr')
  );
}

async function downloadJson3(baseUrl: string): Promise<Json3> {
  const url = baseUrl.replace(/&fmt=[^&]*/g, '') + '&fmt=json3';
  const headers: Record<string, string> = {};
  if (process.env.YT_COOKIE) headers.cookie = process.env.YT_COOKIE;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) }).catch(() => null);
  // YouTube có lúc trả 200 nhưng thân rỗng (bị chặn / thiếu PO token) → coi như lỗi tải
  const body = res?.ok ? await res.text() : '';
  if (!body) throw new HttpError(502, 'Không tải được phụ đề từ YouTube');
  return JSON.parse(body) as Json3;
}

/**
 * Thử lần lượt các client ANDROID → IOS → ANDROID_VR (vì client WEB trả link cần PO token,
 * còn một số client có thể bị YouTube trả LOGIN_REQUIRED hoặc rỗng trên IP datacenter).
 */
async function fetchFromYouTube(videoId: string): Promise<{ sentences: Sentence[]; lang: string; kind: 'manual' | 'asr' }> {
  const yt = await getYt().catch(() => {
    throw new HttpError(502, 'Không kết nối được YouTube, thử lại sau');
  });

  let sawPlayableOk = false;
  let sawTracksNoEn = false;
  let blockedReason = '';
  let lastDownloadErr: HttpError | null = null;

  for (const client of CLIENTS) {
    try {
      const info: any = await yt.getBasicInfo(videoId, { client } as any);
      const b = info.basic_info ?? {};
      if (b.title) saveVideoMeta({ id: videoId, title: b.title, channel: b.author ?? '', durationSec: b.duration ?? 0 });

      const tracks: Track[] = (info.captions?.caption_tracks ?? []).map((t: any) => ({
        lang: t.language_code,
        kind: t.kind === 'asr' ? 'asr' : 'manual',
        baseUrl: t.base_url,
      }));

      const status = info.playability_status?.status;
      const reason = String(info.playability_status?.reason ?? status ?? '').trim();

      if (!tracks.length) {
        if (status && status !== 'OK') {
          blockedReason = reason || status;
          console.warn(`[transcript] ${videoId} (${client}) bị chặn: ${status} — ${reason}`);
        } else {
          sawPlayableOk = true;
        }
        continue;
      }

      const track = pickTrack(tracks);
      if (!track) {
        sawTracksNoEn = true;
        continue;
      }

      try {
        const sentences = segmentSentences(wordsFromJson3(await downloadJson3(track.baseUrl)));
        if (sentences.length) return { sentences, lang: track.lang, kind: track.kind };
        sawPlayableOk = true;
      } catch (e) {
        lastDownloadErr = e instanceof HttpError ? e : new HttpError(502, 'Không tải được phụ đề từ YouTube');
      }
    } catch {
      // thử client tiếp theo
    }
  }

  if (blockedReason) {
    // Phiên visitor cũ đôi khi bị gắn cờ — làm mới cho lần thử sau
    resetYt();
    if (/bot|sign in|login/i.test(blockedReason)) {
      throw new HttpError(
        502,
        'YouTube đang chặn tải phụ đề tự động từ IP máy chủ này (yêu cầu xác minh). Bạn có thể cấu hình YT_COOKIE / proxy trên server hoặc tải file phụ đề (.srt/.vtt) lên.',
      );
    }
    throw new HttpError(502, `YouTube chưa cho tải phụ đề video này (${blockedReason})`);
  }
  if (lastDownloadErr) throw lastDownloadErr;
  if (sawTracksNoEn || sawPlayableOk) throw new HttpError(404, 'Video này không có phụ đề tiếng Anh');
  throw new HttpError(502, 'Không mở được video này (sai link hoặc YouTube đang chặn)');
}

/** Phụ đề đã tách câu của video, lấy từ cache nếu đã có */
export async function getTranscript(videoId: string): Promise<{ sentences: Sentence[]; kind: 'manual' | 'asr' }> {
  const cached = get<{ sentences: string; kind: 'manual' | 'asr' }>(
    'SELECT sentences, kind FROM transcripts WHERE video_id = ?', videoId,
  );
  if (cached) return { sentences: JSON.parse(cached.sentences), kind: cached.kind };

  const { sentences, lang, kind } = await fetchFromYouTube(videoId);

  // transcripts có khoá ngoại tới videos — fetchFromYouTube thường đã lưu, phòng khi thiếu
  run('INSERT OR IGNORE INTO videos (id) VALUES (?)', videoId);
  run(
    'INSERT OR REPLACE INTO transcripts (video_id, lang, kind, sentences) VALUES (?, ?, ?, ?)',
    videoId, lang, kind, JSON.stringify(sentences),
  );
  return { sentences, kind };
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
