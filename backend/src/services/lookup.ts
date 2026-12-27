import { UPGRADES } from '../data/upgrades.ts';
import { get, run } from '../db/index.ts';
import { translate, translateBatch } from './translate.ts';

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
  ipaUk?: string;
  ipaUs?: string;
  audio: string;
  audioUk?: string;
  audioUs?: string;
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
  const audioUs = phonetics.find((p) => /-us\.mp3$/i.test(p.audio ?? ''))?.audio ?? '';
  const audioUk = phonetics.find((p) => /-uk\.mp3$/i.test(p.audio ?? ''))?.audio ?? '';
  const audio = audioUs || audioUk || phonetics.find((p) => p.audio)?.audio || '';

  const ipaUs = phonetics.find((p) => /-us\.mp3$/i.test(p.audio ?? '') && p.text)?.text ?? '';
  const ipaUk = phonetics.find((p) => /-uk\.mp3$/i.test(p.audio ?? '') && p.text)?.text ?? '';
  const ipa = entries.find((e) => e.phonetic)?.phonetic ?? ipaUs ?? ipaUk ?? phonetics.find((p) => p.text)?.text ?? '';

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

  return { ipa, ipaUk: ipaUk || undefined, ipaUs: ipaUs || undefined, audio, audioUk: audioUk || undefined, audioUs: audioUs || undefined, definitions };
}

async function fetchDict(word: string): Promise<DictData | null> {
  const cached = await get<{ data: string }>('SELECT data FROM dictionary_cache WHERE word = ?', word);
  if (cached) return JSON.parse(cached.data) as DictData | null;

  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) {
    // Cache cả trường hợp từ điển không có để tránh gọi lại mạng
    await run(
      'INSERT INTO dictionary_cache (word, data) VALUES (?, ?) ON CONFLICT (word) DO UPDATE SET data = excluded.data',
      word,
      'null',
    );
    return null;
  }
  if (!res.ok) return null;

  const data = normalize((await res.json()) as RawEntry[]);
  await run(
    'INSERT INTO dictionary_cache (word, data) VALUES (?, ?) ON CONFLICT (word) DO UPDATE SET data = excluded.data',
    word,
    JSON.stringify(data),
  );
  return data;
}

const UK_ACCENT = /^(UK|RP|SSB|British|England|Received Pronunciation)$/i;
const US_ACCENT = /^(US|GA|GenAm|General American|American|Canada|CA)$/i;

function parseWiktionaryIpa(wikitext: string): { uk?: string; us?: string } | null {
  const en = `\n${wikitext}`.split(/\n==(?!=)/).find((s) => s.startsWith('English=='));
  if (!en) return null;
  const cands: { pron: string; accents: string[] }[] = [];
  for (const line of en.split('\n')) {
    if (!line.startsWith('*')) continue;
    const lineAccents = [
      ...[...line.matchAll(/\{\{(?:a|accent)\|([^}]*)\}\}/g)].flatMap((m) => m[1].split('|')),
      ...[...line.matchAll(/\{\{(?!IPA\|)[^}]*\|a=([^|}]+)/g)].flatMap((m) => m[1].split(',')),
    ];
    for (const m of line.matchAll(/\{\{IPA\|en\|([^}]*)\}\}/g)) {
      const params = m[1].split('|').map((p) => p.trim());
      const pron = params.find((p) => /^\/[^/]+\/$/.test(p));
      if (!pron) continue;
      const own = params.find((p) => /^a=/.test(p))?.slice(2);
      cands.push({ pron, accents: (own ? own.split(',') : lineAccents).map((a) => a.trim()).filter(Boolean) });
    }
  }
  if (!cands.length) return null;
  const generic = cands.find((c) => !c.accents.length)?.pron;
  const uk = cands.find((c) => c.accents.some((a) => UK_ACCENT.test(a)))?.pron ?? generic ?? cands[0].pron;
  const us = cands.find((c) => c.accents.some((a) => US_ACCENT.test(a)))?.pron ?? generic ?? cands[0].pron;
  return { uk, us };
}

/** Dự phòng IPA từ Wiktionary (CC BY-SA) cho những từ Free Dictionary API bỏ sót như "your", "doesn't", "sleepiness"… */
async function fetchWiktionaryIpa(word: string): Promise<{ uk?: string; us?: string } | null> {
  const key = word.toLowerCase().trim();
  if (!key || key.length > 60 || /\s/.test(key)) return null;
  const cacheKey = `wikt:${key}`;
  const cached = await get<{ data: string }>('SELECT data FROM dictionary_cache WHERE word = ?', cacheKey);
  if (cached) return JSON.parse(cached.data) as { uk?: string; us?: string } | null;

  try {
    const url = `https://en.wiktionary.org/w/api.php?action=parse&format=json&formatversion=2&prop=wikitext&redirects=1&page=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ielts-learn/1.0 (vocabulary study app)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { parse?: { wikitext?: string } };
    const parsed = json.parse?.wikitext ? parseWiktionaryIpa(json.parse.wikitext) : null;
    await run(
      'INSERT INTO dictionary_cache (word, data) VALUES (?, ?) ON CONFLICT (word) DO UPDATE SET data = excluded.data',
      cacheKey,
      JSON.stringify(parsed),
    );
    return parsed;
  } catch {
    return null;
  }
}

const WEAK_IPA: Record<string, { uk: string; us: string }> = {
  a: { uk: 'ə', us: 'ə' },
  an: { uk: 'ən', us: 'ən' },
  the: { uk: 'ðə', us: 'ðə' },
  of: { uk: 'əv', us: 'əv' },
  to: { uk: 'tə', us: 'tə' },
  and: { uk: 'ənd', us: 'ənd' },
  for: { uk: 'fə', us: 'fɚ' },
  at: { uk: 'ət', us: 'ət' },
  from: { uk: 'frəm', us: 'frəm' },
  as: { uk: 'əz', us: 'əz' },
};

const bareIpa = (s?: string) => s?.trim().replace(/^[/[]+|[/\]]+$/g, '').trim() || '';

async function singleWordIpa(word: string): Promise<{ uk?: string; us?: string } | null> {
  const clean = word.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '');
  if (!clean) return null;
  if (WEAK_IPA[clean]) return WEAK_IPA[clean];
  const { data } = await lookupDict(clean);
  if (data?.ipa || data?.ipaUk || data?.ipaUs) {
    return { uk: data.ipaUk ?? data.ipa, us: data.ipaUs ?? data.ipa };
  }
  return fetchWiktionaryIpa(clean);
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

async function curatedMeaningVi(word: string): Promise<string> {
  const key = word.toLowerCase().trim();
  const upgrade = UPGRADES.flatMap((u) => u.upgrades).find((item) => item.word.toLowerCase() === key);
  if (upgrade?.vi) return upgrade.vi;
  const hasTopics = await get<{ exists: boolean }>("SELECT to_regclass('public.topic_words') IS NOT NULL AS exists");
  if (!hasTopics?.exists) return '';
  return (await get<{ meaning_vi: string }>(
    "SELECT meaning_vi FROM topic_words WHERE lower(word) = ? AND meaning_vi <> '' LIMIT 1",
    key,
  ))?.meaning_vi ?? '';
}

/** Tra cứu song song từ điển, phiên âm UK/US (kèm Wiktionary), nghĩa IELTS/Google và bản dịch câu ngữ cảnh. */
export async function lookup(word: string, sentence?: string) {
  const trimmed = word.trim();
  const isPhrase = /\s/.test(trimmed);
  const [dict, rawMeaningVi, sentenceVi] = await Promise.all([
    lookupDict(trimmed),
    translate(isPhrase ? trimmed : trimmed.toLowerCase()),
    sentence ? translate(sentence) : Promise.resolve(''),
  ]);

  const curated = !isPhrase ? ((await curatedMeaningVi(trimmed)) || (await curatedMeaningVi(dict.lemma))) : '';
  const meaningVi = curated || rawMeaningVi;
  // Khi tra từ đơn không có ngữ cảnh, dịch 1–2 định nghĩa chính (ưu tiên nghĩa không thuần vật lý) để đủ nghĩa học thuật IELTS
  let definitionVi = '';
  if (!isPhrase && !sentence && dict.data?.definitions.length) {
    const defs = dict.data.definitions.map((d) => d.definition);
    const nonPhysical = defs.find((d) => !/^\(of (a |an )?(substance|object|material|thing)\b/i.test(d));
    const picked = nonPhysical && nonPhysical !== defs[0] ? [nonPhysical, defs[0]] : defs.slice(0, 2);
    const translated = await translateBatch(picked).catch(() => []);
    definitionVi = [...new Set(translated.filter(Boolean))].join(' · ');
  }

  let ipa = dict.data?.ipa ?? '';
  let ipaUk = dict.data?.ipaUk ?? '';
  let ipaUs = dict.data?.ipaUs ?? '';

  if (!isPhrase && (!ipa || (!ipaUk && !ipaUs))) {
    const wikt = (await fetchWiktionaryIpa(trimmed)) ?? (dict.lemma !== trimmed.toLowerCase() ? await fetchWiktionaryIpa(dict.lemma) : null);
    if (wikt) {
      ipaUk = ipaUk || wikt.uk || '';
      ipaUs = ipaUs || wikt.us || '';
      ipa = ipa || ipaUs || ipaUk;
    }
  } else if (isPhrase && !ipa) {
    const parts = trimmed.split(/\s+/).filter(Boolean);
    if (parts.length >= 2 && parts.length <= 5) {
      const pairs = await Promise.all(parts.map(singleWordIpa));
      const uks = pairs.map((p) => bareIpa(p?.uk ?? p?.us));
      const uss = pairs.map((p) => bareIpa(p?.us ?? p?.uk));
      if (uks.every(Boolean) && uss.every(Boolean)) {
        ipaUk = `/${uks.join(' ')}/`;
        ipaUs = `/${uss.join(' ')}/`;
        ipa = ipaUs;
      }
    }
  }

  return {
    word: dict.lemma,
    ipa,
    ipaUk: ipaUk || undefined,
    ipaUs: ipaUs || undefined,
    audio: dict.data?.audio ?? '',
    audioUk: dict.data?.audioUk || undefined,
    audioUs: dict.data?.audioUs || undefined,
    definitions: dict.data?.definitions ?? [],
    meaningVi,
    definitionVi: definitionVi || undefined,
    sentenceVi,
  };
}
