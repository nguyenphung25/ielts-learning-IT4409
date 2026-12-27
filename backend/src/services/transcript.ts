import { get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { parseSrtOrVtt, segmentSentences, sentencesFromTimedChunks, wordsFromJson3, type Json3, type Sentence } from './transcript-parse.ts';
import { getVideoMeta, getYt, resetYt, saveVideoMeta, thumbOf } from './youtube.ts';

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
      if (b.title) await saveVideoMeta({ id: videoId, title: b.title, channel: b.author ?? '', durationSec: b.duration ?? 0 });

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
        'YouTube đang chặn tải phụ đề tự động từ IP máy chủ này (yêu cầu xác minh). Bạn có thể cấu hình SUPADATA_API_KEY / YT_COOKIE trên server hoặc tải file phụ đề (.srt/.vtt) lên.',
      );
    }
    throw new HttpError(502, `YouTube chưa cho tải phụ đề video này (${blockedReason})`);
  }
  if (lastDownloadErr) throw lastDownloadErr;
  if (sawTracksNoEn || sawPlayableOk) throw new HttpError(404, 'Video này không có phụ đề tiếng Anh');
  throw new HttpError(502, 'Không mở được video này (sai link hoặc YouTube đang chặn)');
}

/** Lấy tiêu đề + tên kênh qua YouTube oEmbed (không bị chặn IP datacenter) nếu InnerTube chưa lưu được */
async function ensureVideoMetaViaOEmbed(videoId: string, fallbackDurationSec: number) {
  const existing = await getVideoMeta(videoId);
  if (existing?.title) return;
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return;
    const data = (await res.json()) as { title?: string; author_name?: string };
    if (data.title) {
      await saveVideoMeta({
        id: videoId,
        title: data.title,
        channel: data.author_name ?? '',
        durationSec: existing?.duration_sec || fallbackDurationSec,
      });
    }
  } catch {
    // không chặn việc trả phụ đề nếu oEmbed lỗi mạng tạm thời
  }
}

interface SupadataResponse {
  lang?: string;
  content?: { text?: string; offset?: number; duration?: number; lang?: string }[] | string;
}

/** Fallback qua Supadata API khi YouTube chặn IP máy chủ cloud (Railway/Render/AWS) */
async function fetchFromSupadata(
  videoId: string,
): Promise<{ sentences: Sentence[]; lang: string; kind: 'manual' | 'asr' } | null> {
  const apiKey = process.env.SUPADATA_API_KEY?.trim();
  if (!apiKey) return null;

  const qs = new URLSearchParams({
    url: `https://www.youtube.com/watch?v=${videoId}`,
    lang: 'en',
    text: 'false',
    mode: 'native',
  });
  const res = await fetch(`https://api.supadata.ai/v1/transcript?${qs}`, {
    headers: { 'x-api-key': apiKey },
    signal: AbortSignal.timeout(20000),
  }).catch(() => null);

  if (!res) throw new HttpError(502, 'Không kết nối được dịch vụ phụ đề dự phòng (Supadata)');
  if (res.status === 404 || res.status === 206) {
    throw new HttpError(404, 'Video này không có phụ đề tiếng Anh');
  }
  if (res.status === 401 || res.status === 403) {
    console.warn(`[transcript] Supadata bị từ chối (${res.status}) — kiểm tra lại SUPADATA_API_KEY`);
    throw new HttpError(502, 'Khoá SUPADATA_API_KEY không hợp lệ hoặc đã bị khoá');
  }
  if (res.status === 402 || res.status === 429) {
    console.warn(`[transcript] Supadata hết hạn mức (${res.status})`);
    throw new HttpError(502, 'Dịch vụ phụ đề dự phòng (Supadata) đã hết hạn mức tháng này');
  }
  if (!res.ok) {
    console.warn(`[transcript] Supadata trả lỗi HTTP ${res.status}`);
    throw new HttpError(502, `Không tải được phụ đề từ dịch vụ dự phòng (lỗi ${res.status})`);
  }

  const data = (await res.json().catch(() => null)) as SupadataResponse | null;
  const lang = String(data?.lang ?? '').trim();
  if (lang && !(lang === 'en' || lang.startsWith('en-'))) {
    throw new HttpError(404, 'Video này không có phụ đề tiếng Anh');
  }
  const chunks = Array.isArray(data?.content) ? data.content : [];
  const sentences = sentencesFromTimedChunks(chunks);
  if (!sentences.length) throw new HttpError(404, 'Phụ đề của video này trống');

  await ensureVideoMetaViaOEmbed(videoId, Math.ceil(sentences[sentences.length - 1].end));
  return { sentences, lang: lang || 'en', kind: 'manual' };
}

/** Phụ đề đã tách câu của video, lấy từ cache nếu đã có */
export async function getTranscript(videoId: string): Promise<{ sentences: Sentence[]; kind: 'manual' | 'asr' }> {
  const cached = await get<{ sentences: string; kind: 'manual' | 'asr' }>(
    'SELECT sentences, kind FROM transcripts WHERE video_id = ?', videoId,
  );
  if (cached) return { sentences: JSON.parse(cached.sentences), kind: cached.kind };

  let result: { sentences: Sentence[]; lang: string; kind: 'manual' | 'asr' };
  let source: 'youtube' | 'supadata' = 'youtube';
  try {
    result = await fetchFromYouTube(videoId);
  } catch (err) {
    // Chỉ fallback sang Supadata khi YouTube bị chặn/lỗi mạng (502), không gọi tốn quota khi video thật sự không có phụ đề (404)
    if (err instanceof HttpError && err.status >= 500 && process.env.SUPADATA_API_KEY?.trim()) {
      const fb = await fetchFromSupadata(videoId);
      if (!fb) throw err;
      result = fb;
      source = 'supadata';
    } else {
      throw err;
    }
  }

  // transcripts có khoá ngoại tới videos — fetchFromYouTube / oEmbed thường đã lưu, phòng khi thiếu
  await run('INSERT INTO videos (id, thumbnail) VALUES (?, ?) ON CONFLICT (id) DO NOTHING', videoId, thumbOf(videoId));
  await run(
    `INSERT INTO transcripts (video_id, lang, kind, sentences, source) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (video_id) DO UPDATE SET
       lang = excluded.lang,
       kind = excluded.kind,
       sentences = excluded.sentences,
       source = excluded.source,
       fetched_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')`,
    videoId, result.lang, result.kind, JSON.stringify(result.sentences), source,
  );
  return { sentences: result.sentences, kind: result.kind };
}

/** Lưu phụ đề người dùng tải lên, thay phụ đề đang cache của video (dùng chung cho mọi người) */
export async function saveUploadedTranscript(videoId: string, content: string): Promise<Sentence[]> {
  const sentences = parseSrtOrVtt(content).map(({ i, start, end, text }) => ({ i, start, end, text }));
  if (!sentences.length) throw new HttpError(400, 'Không đọc được câu nào — hãy kiểm tra định dạng .srt hoặc .vtt');
  await run('INSERT INTO videos (id, thumbnail) VALUES (?, ?) ON CONFLICT (id) DO NOTHING', videoId, thumbOf(videoId));
  await run(
    `INSERT INTO transcripts (video_id, lang, kind, sentences, source) VALUES (?, 'en', 'manual', ?, 'upload')
     ON CONFLICT (video_id) DO UPDATE SET
       lang = excluded.lang,
       kind = excluded.kind,
       sentences = excluded.sentences,
       source = excluded.source,
       fetched_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')`,
    videoId, JSON.stringify(sentences),
  );
  return sentences;
}
