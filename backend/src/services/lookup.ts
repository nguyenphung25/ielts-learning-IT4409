import { get, run } from '../db/index.ts';
import { translate } from './translate.ts';

interface RawEntry {
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech: string;
    definitions: { definition: string; example?: string }[];
  }[];
}

export interface DictData {
  ipa: string;
  audio: string;
  definitions: { pos: string; definition: string; example?: string }[];
}

/** Sinh các dạng gốc có thể có (ví dụ: papers → paper, studied → study, running → run). */
export function candidates(word: string): string[] {
  const w = word.toLowerCase().trim();
  const out = [w];
  const add = (x: string) => x.length > 2 && !out.includes(x) && out.push(x);

  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + 'e');
  }
  // Chữ cái cuối nhân đôi: running → run, stopped → stop
  if (/(.)\1(ing|ed)$/.test(w)) add(w.replace(/(.)\1(ing|ed)$/, '$1'));

  return out;
}

function normalize(entries: RawEntry[]): DictData {
  const phonetics = entries.flatMap((e) => e.phonetics ?? []);
  const audio =
    phonetics.find((p) => p.audio?.endsWith('-us.mp3'))?.audio ??
    phonetics.find((p) => p.audio?.endsWith('-uk.mp3'))?.audio ??
    phonetics.find((p) => p.audio)?.audio ??
    '';
  const ipa = entries.find((e) => e.phonetic)?.phonetic ?? phonetics.find((p) => p.text)?.text ?? '';
  const definitions = entries
    .flatMap((e) => e.meanings ?? [])
    .flatMap((m) =>
      m.definitions.slice(0, 2).map((d) => ({
        pos: m.partOfSpeech,
        definition: d.definition,
        example: d.example,
      })),
    )
    .slice(0, 5);

  return { ipa, audio, definitions };
}

async function fetchDict(word: string): Promise<DictData | null> {
  const cached = get<{ data: string }>('SELECT data FROM dictionary_cache WHERE word = ?', word);
  if (cached) return JSON.parse(cached.data) as DictData | null;

  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) {
    // Cache cả trường hợp từ điển không có để tránh gọi lại mạng
    run('INSERT OR REPLACE INTO dictionary_cache (word, data) VALUES (?, ?)', word, 'null');
    return null;
  }
  if (!res.ok) return null;

  const data = normalize((await res.json()) as RawEntry[]);
  run('INSERT OR REPLACE INTO dictionary_cache (word, data) VALUES (?, ?)', word, JSON.stringify(data));
  return data;
}

/** Thử lần lượt các dạng gốc, lấy dạng đầu tiên có trong từ điển. Cụm nhiều từ thì không tách đuôi. */
export async function lookupDict(word: string): Promise<{ lemma: string; data: DictData | null }> {
  const clean = word.toLowerCase().trim();
  const parts = clean.split(/\s+/);
  if (parts.length > 3) return { lemma: clean, data: null };
  if (parts.length > 1) {
    const data = await fetchDict(clean).catch(() => null);
    return { lemma: clean, data };
  }
  for (const c of candidates(clean)) {
    const data = await fetchDict(c).catch(() => null);
    if (data) return { lemma: c, data };
  }
  return { lemma: clean, data: null };
}

/** Tra cứu song song từ điển, nghĩa của từ và bản dịch câu ngữ cảnh. */
export async function lookup(word: string, sentence?: string) {
  const [dict, meaningVi, sentenceVi] = await Promise.all([
    lookupDict(word),
    translate(word.toLowerCase()),
    sentence ? translate(sentence) : Promise.resolve(''),
  ]);

  return {
    word: dict.lemma,
    ipa: dict.data?.ipa ?? '',
    audio: dict.data?.audio ?? '',
    definitions: dict.data?.definitions ?? [],
    meaningVi,
    sentenceVi,
  };
}
