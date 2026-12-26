// Xử lý phụ đề thuần (không đụng DB, không gọi mạng) — để unit test chạy độc lập.

export interface Sentence { i: number; start: number; end: number; text: string }
/** Một từ có mốc thời gian (giây) */
export interface TWord { w: string; s: number; e: number }

export interface Json3 {
  events?: { tStartMs?: number; dDurationMs?: number; segs?: { utf8?: string; tOffsetMs?: number }[] }[];
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Bỏ chú thích không phải lời nói: [Music], (applause), ♪, >> */
export function cleanText(s: string) {
  return s.replace(/\[[^\]]*\]|\([^)]*\)|♪+|>>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Chia thời gian của một đoạn cho từng từ theo độ dài ký tự */
function distribute(text: string, start: number, end: number): TWord[] {
  const tokens = text.split(' ').filter(Boolean);
  const total = tokens.reduce((a, t) => a + t.length + 1, 0);
  let acc = 0;
  return tokens.map((w) => {
    const s = start + ((end - start) * acc) / total;
    acc += w.length + 1;
    return { w, s: round(s), e: round(start + ((end - start) * acc) / total) };
  });
}

/** JSON phụ đề YouTube (fmt=json3) → danh sách từ có mốc thời gian */
export function wordsFromJson3(json: Json3): TWord[] {
  const out: TWord[] = [];
  for (const ev of json.events ?? []) {
    const segs = ev.segs ?? [];
    if (!segs.length) continue;
    const t0 = (ev.tStartMs ?? 0) / 1000;
    const t1 = t0 + (ev.dDurationMs ?? 2000) / 1000;
    const hasWordTiming = segs.length > 1 && segs.some((s) => s.tOffsetMs != null);
    if (hasWordTiming) {
      // Phụ đề tự động: mỗi seg là một từ, có mốc riêng
      segs.forEach((seg, k) => {
        const w = cleanText(seg.utf8 ?? '');
        if (!w) return;
        const s = t0 + (seg.tOffsetMs ?? 0) / 1000;
        const next = segs[k + 1]?.tOffsetMs;
        const e = next != null ? t0 + next / 1000 : t1;
        out.push({ w, s: round(s), e: round(Math.max(e, s + 0.1)) });
      });
    } else {
      out.push(...distribute(cleanText(segs.map((s) => s.utf8 ?? '').join(' ')), t0, t1));
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

const ENDS = /[.!?…]["'”’)]*$/;
const ABBREV = /^(Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e)\.$/i;

/** Gom từ thành câu: có dấu câu thì cắt ở .?!, không có thì cắt khi im lặng lâu hoặc câu quá dài */
export function segmentSentences(words: TWord[]): Sentence[] {
  if (!words.length) return [];
  // Phụ đề tự động thường không có dấu câu
  const punctuated = words.filter((w) => ENDS.test(w.w)).length / words.length > 0.03;
  const groups: TWord[][] = [];
  let cur: TWord[] = [];

  words.forEach((w, k) => {
    cur.push(w);
    const next = words[k + 1];
    if (!next) return;
    if (punctuated) {
      if ((ENDS.test(w.w) && !ABBREV.test(w.w)) || cur.length >= 35) {
        groups.push(cur);
        cur = [];
      }
    } else if (next.s - w.e > 0.7) {
      groups.push(cur);
      cur = [];
    } else if (cur.length >= 18) {
      // Câu quá dài: cắt ở chỗ ngắt nghỉ lâu nhất, giữ phần còn lại cho câu sau
      const at = longestPause(cur, words[k + 1]);
      groups.push(cur.slice(0, at));
      cur = cur.slice(at);
    }
  });
  if (cur.length) groups.push(cur);

  return groups.map((g, i) => {
    const text = g.map((w) => w.w).join(' ');
    // Phụ đề tự động không biết đâu là đầu câu → chỉ viết hoa câu đầu tiên
    const cap = punctuated || i === 0;
    return { i, start: g[0].s, end: g[g.length - 1].e, text: cap ? text.charAt(0).toUpperCase() + text.slice(1) : text };
  });
}

/** Vị trí cắt (số từ giữ lại) có khoảng lặng dài nhất, giữ ít nhất 10 từ để câu không quá vụn */
function longestPause(cur: TWord[], next: TWord): number {
  let best = cur.length;
  let bestGap = -1;
  for (let j = 10; j <= cur.length; j++) {
    const after = j < cur.length ? cur[j] : next;
    const gap = after.s - cur[j - 1].e;
    if (gap > bestGap) {
      bestGap = gap;
      best = j;
    }
  }
  return best;
}

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})`;
const CUE = new RegExp(`^\\s*${TIME}\\s*-->\\s*${TIME}`);
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };

function decodeEntities(s: string) {
  return s.replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, e: string) => ENTITIES[e]);
}

/** Chuyển danh sách đoạn có mốc ms (vd. từ Supadata API) thành câu chuẩn */
export function sentencesFromTimedChunks(
  chunks: { text?: string; offset?: number; duration?: number }[],
): Sentence[] {
  const events = chunks
    .filter((c) => typeof c.text === 'string' && c.text.trim())
    .map((c) => ({
      tStartMs: Math.max(0, Number(c.offset ?? 0)),
      dDurationMs: Math.max(200, Number(c.duration ?? 2000)),
      segs: [{ utf8: decodeEntities(c.text!.replace(/\r?\n/g, ' ')) }],
    }));
  return segmentSentences(wordsFromJson3({ events }));
}

const seconds = (h: string | undefined, m: string, s: string, ms: string) =>
  Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, '0')) / 1000;

/** Phụ đề .srt hoặc .vtt → câu, mỗi câu kèm mốc thời gian ước lượng của từng từ */
export function parseSrtOrVtt(raw: string): (Sentence & { words: TWord[] })[] {
  const lines = raw.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const words: TWord[] = [];
  for (let k = 0; k < lines.length; k++) {
    const m = CUE.exec(lines[k]);
    if (!m) continue;
    const start = seconds(m[1], m[2], m[3], m[4]);
    const end = seconds(m[5], m[6], m[7], m[8]);
    const body: string[] = [];
    // Lời của cue kéo dài tới dòng trống (hoặc tới mốc thời gian kế tiếp nếu file thiếu dòng trống)
    while (k + 1 < lines.length && lines[k + 1].trim() && !CUE.test(lines[k + 1])) body.push(lines[++k]);
    if (CUE.test(lines[k + 1] ?? '') && /^\d+$/.test(body.at(-1)?.trim() ?? '')) body.pop();
    const text = cleanText(
      body.join(' ')
        .replace(/<[^>]*>|\{\\[^}]*\}/g, '')
        .replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, e: string) => ENTITIES[e]),
    );
    if (text && end > start) words.push(...distribute(text, start, end));
  }
  words.sort((a, b) => a.s - b.s);

  let from = 0;
  return segmentSentences(words).map((s) => {
    const n = s.text.split(' ').length;
    return { ...s, words: words.slice(from, (from += n)) };
  });
}
