import fs from 'node:fs';
import path from 'node:path';

// NGSL 1.2 (Browne, Culligan & Phillips, CC BY-SA 4.0): 2.809 từ gốc phổ biến nhất kèm mọi dạng chia.
const DIR = path.resolve(import.meta.dirname, '..', '..', 'data', 'ngsl');

interface NgslData {
  rank: Map<string, number>;
  lemma: Map<string, string>;
  lemmaRank: Map<string, number>;
  sup: Set<string>;
  lemmas: { word: string; rank: number }[];
}

let cache: NgslData | null = null;

const lines = (file: string) =>
  fs.readFileSync(path.join(DIR, file), 'utf8').replace(/^﻿/, '').split(/\r?\n/);

const cells = (line: string) => line.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);

function load(): NgslData {
  if (cache) return cache;
  const lemmaRank = new Map<string, number>();
  for (const line of lines('NGSL_12_stats.csv').slice(1)) {
    const [word, rank] = cells(line);
    if (word) lemmaRank.set(word, Number(rank));
  }
  const rank = new Map<string, number>();
  const lemma = new Map<string, string>();
  for (const line of lines('NGSL_12_lemmatized_for_research.csv')) {
    if (line.startsWith('#')) continue;
    const forms = cells(line);
    const value = lemmaRank.get(forms[0]);
    if (value === undefined) continue;
    for (const form of forms) {
      if ((rank.get(form) ?? Infinity) > value) {
        rank.set(form, value);
        lemma.set(form, forms[0]);
      }
    }
  }
  const sup = new Set(lines('SUP_lemmatized.csv').flatMap(cells));
  const lemmas = [...lemmaRank].map(([word, value]) => ({ word, rank: value })).sort((a, b) => a.rank - b.rank);
  cache = { rank, lemma, lemmaRank, sup, lemmas };
  return cache;
}

export const NGSL_SIZE = 2809;

/** Danh sách từ gốc NGSL theo thứ hạng tần suất (1 = phổ biến nhất). */
export function ngslLemmas(): readonly { word: string; rank: number }[] {
  return load().lemmas;
}

/** Hạng NGSL của một dạng từ; 0 = từ bổ sung (thứ, tháng, số); null = ngoài danh sách. */
export function ngslRank(word: string): number | null {
  const { rank, sup } = load();
  const key = word.toLowerCase();
  if (sup.has(key)) return 0;
  return rank.get(key) ?? null;
}

/** Hạng của chính từ gốc (nếu `word` là từ gốc), ngược lại là hạng của dạng từ. */
export function ngslLemmaRank(word: string): number | null {
  return load().lemmaRank.get(word.toLowerCase()) ?? ngslRank(word);
}

/** Từ gốc NGSL của một dạng từ (studies → study); null nếu ngoài danh sách. */
export function ngslLemma(word: string): string | null {
  const { lemma, lemmaRank } = load();
  const key = word.toLowerCase();
  return lemmaRank.has(key) ? key : (lemma.get(key) ?? null);
}

export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export function cefrOfRank(rank: number | null): Cefr {
  if (rank === null) return 'C1';
  return rank <= 500 ? 'A1' : rank <= 1000 ? 'A2' : rank <= 2000 ? 'B1' : 'B2';
}

export function frequencyBand(rank: number | null): string {
  if (rank === null) return 'Ngoài NGSL';
  if (rank === 0) return 'Từ cơ bản bổ sung';
  return rank <= 1000 ? 'NGSL 1–1000' : rank <= 2000 ? 'NGSL 1001–2000' : 'NGSL 2001–2809';
}

const CEFR_IELTS: Record<Cefr, string> = { A1: 'dưới 3.0', A2: '3.0–3.5', B1: '4.0–5.0', B2: '5.5–6.5', C1: '7.0–8.0' };

/** Quy đổi tham khảo CEFR → khoảng band IELTS. */
export function ieltsBand(cefr: Cefr): string {
  return CEFR_IELTS[cefr];
}
