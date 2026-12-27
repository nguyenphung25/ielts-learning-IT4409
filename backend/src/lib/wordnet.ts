import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// WordNet 3.1 (gói wordnet-db, dữ liệu offline của Princeton).
// Index nạp vào bộ nhớ một lần; dòng dữ liệu đọc theo byte offset khi cần.
const require = createRequire(import.meta.url);
const DICT_DIR: string = (require('wordnet-db') as { path: string }).path;

export type WnPos = 'n' | 'v' | 'a' | 'r';
const FILE: Record<WnPos, string> = { n: 'noun', v: 'verb', a: 'adj', r: 'adv' };
export const POS_NAME: Record<WnPos, string> = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' };
const ALL_POS: WnPos[] = ['v', 'n', 'a', 'r'];

interface IndexEntry {
  offsets: number[];
  /** Số nghĩa được gắn nhãn trong ngữ liệu SemCor — xấp xỉ độ phổ biến. */
  tagCount: number;
}

interface Synset {
  words: string[];
  gloss: string;
  examples: string[];
  pointers: { symbol: string; offset: number; pos: WnPos; source: number; target: number }[];
}

let index: Map<string, Partial<Record<WnPos, IndexEntry>>> | null = null;

function loadIndex() {
  if (index) return index;
  const map = new Map<string, Partial<Record<WnPos, IndexEntry>>>();
  for (const pos of ALL_POS) {
    for (const line of fs.readFileSync(path.join(DICT_DIR, `index.${FILE[pos]}`), 'utf8').split('\n')) {
      if (!line || line.startsWith(' ')) continue;
      const parts = line.trim().split(' ');
      const synsetCount = Number(parts[2]);
      const offsets = parts.slice(parts.length - synsetCount).map(Number);
      const tagCount = Number(parts[parts.length - synsetCount - 1]) || 0;
      const entry = map.get(parts[0]) ?? {};
      entry[pos] = { offsets, tagCount };
      map.set(parts[0], entry);
    }
  }
  index = map;
  return map;
}

const files = new Map<WnPos, number>();
const synsetCache = new Map<string, Synset>();

const toWord = (value: string) => value.replace(/\(.*\)$/, '').replace(/_/g, ' ');
const toKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, '_');

function readSynset(pos: WnPos, offset: number): Synset {
  const key = `${pos}:${offset}`;
  const hit = synsetCache.get(key);
  if (hit) return hit;
  let fd = files.get(pos);
  if (fd === undefined) {
    fd = fs.openSync(path.join(DICT_DIR, `data.${FILE[pos]}`), 'r');
    files.set(pos, fd);
  }
  let size = 4096;
  let line = '';
  for (;;) {
    const buffer = Buffer.alloc(size);
    const read = fs.readSync(fd, buffer, 0, size, offset);
    const text = buffer.subarray(0, read).toString('utf8');
    const newline = text.indexOf('\n');
    if (newline >= 0 || read < size) {
      line = newline >= 0 ? text.slice(0, newline) : text;
      break;
    }
    size *= 2;
  }
  const bar = line.indexOf(' | ');
  const head = (bar >= 0 ? line.slice(0, bar) : line).trim().split(' ');
  const rawGloss = bar >= 0 ? line.slice(bar + 3).trim() : '';
  const wordCount = parseInt(head[3], 16);
  const words: string[] = [];
  let i = 4;
  for (let k = 0; k < wordCount; k++, i += 2) words.push(toWord(head[i]));
  const pointerCount = Number(head[i++]);
  const pointers: Synset['pointers'] = [];
  for (let k = 0; k < pointerCount; k++, i += 4) {
    const sourceTarget = head[i + 3];
    pointers.push({
      symbol: head[i],
      offset: Number(head[i + 1]),
      pos: head[i + 2] === 's' ? 'a' : (head[i + 2] as WnPos),
      source: parseInt(sourceTarget.slice(0, 2), 16),
      target: parseInt(sourceTarget.slice(2), 16),
    });
  }
  // Phần chú giải: định nghĩa; "ví dụ 1"; "ví dụ 2"
  const examples = [...rawGloss.matchAll(/"([^"]+)"/g)].map((match) => match[1].trim());
  const gloss = rawGloss.replace(/;?\s*"[^"]*"/g, '').replace(/;\s*$/, '').trim();
  const synset: Synset = { words, gloss, examples, pointers };
  synsetCache.set(key, synset);
  return synset;
}

export function hasWord(word: string, pos?: WnPos): boolean {
  const entry = loadIndex().get(toKey(word));
  return Boolean(entry && (!pos || entry[pos]));
}

export function posOf(word: string): WnPos[] {
  const entry = loadIndex().get(toKey(word));
  return entry ? (Object.keys(entry) as WnPos[]) : [];
}

export function tagCount(word: string, pos?: WnPos): number {
  const entry = loadIndex().get(toKey(word));
  if (!entry) return 0;
  if (pos) return entry[pos]?.tagCount ?? 0;
  return Object.values(entry).reduce((sum, value) => sum + (value?.tagCount ?? 0), 0);
}

function synsets(word: string, pos: WnPos): Synset[] {
  return (loadIndex().get(toKey(word))?.[pos]?.offsets ?? []).map((offset) => readSynset(pos, offset));
}

const SUFFIX_RULES: [RegExp, string, WnPos][] = [
  [/ies$/, 'y', 'n'],
  [/ses$/, 's', 'n'],
  [/xes$/, 'x', 'n'],
  [/ches$/, 'ch', 'n'],
  [/shes$/, 'sh', 'n'],
  [/s$/, '', 'n'],
  [/ies$/, 'y', 'v'],
  [/es$/, 'e', 'v'],
  [/es$/, '', 'v'],
  [/s$/, '', 'v'],
  [/ied$/, 'y', 'v'],
  [/ed$/, 'e', 'v'],
  [/ed$/, '', 'v'],
  [/([^aeiou])\1ed$/, '$1', 'v'],
  [/ing$/, 'e', 'v'],
  [/ing$/, '', 'v'],
  [/([^aeiou])\1ing$/, '$1', 'v'],
  [/er$/, '', 'a'],
  [/est$/, '', 'a'],
  [/ier$/, 'y', 'a'],
  [/iest$/, 'y', 'a'],
];

/** Dạng gốc trong WordNet của một từ đã chia (studies → study, decided → decide). */
export function baseForms(word: string): { lemma: string; pos: WnPos }[] {
  const lower = word.trim().toLowerCase();
  const found: { lemma: string; pos: WnPos }[] = [];
  const push = (lemma: string, pos: WnPos) => {
    if (hasWord(lemma, pos) && !found.some((item) => item.lemma === lemma && item.pos === pos)) found.push({ lemma, pos });
  };
  for (const pos of posOf(lower)) push(lower, pos);
  for (const [pattern, replacement, pos] of SUFFIX_RULES) {
    if (pattern.test(lower)) push(lower.replace(pattern, replacement), pos);
  }
  return found;
}

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** Ứng viên phái sinh theo phụ tố quen thuộc (chỉ giữ từ có thật trong WordNet). */
function affixCandidates(word: string, pos: WnPos): { word: string; pos: WnPos }[] {
  const out: { word: string; pos: WnPos }[] = [];
  const stem = word.endsWith('y') ? `${word.slice(0, -1)}i` : word;
  if (pos === 'a') {
    const adverb = word.endsWith('le') ? `${word.slice(0, -1)}y` : word.endsWith('ic') ? `${word}ally` : `${stem}ly`;
    out.push({ word: adverb, pos: 'r' }, { word: `${stem}ness`, pos: 'n' });
    for (const prefix of ['un', 'in', 'im', 'ir', 'il', 'dis']) out.push({ word: prefix + word, pos: 'a' });
  }
  if (pos === 'v') {
    out.push({ word: `${word}ment`, pos: 'n' });
    out.push({ word: `${word.endsWith('e') ? word.slice(0, -1) : word}able`, pos: 'a' });
    out.push({ word: word.endsWith('e') ? `${word}r` : `${word}er`, pos: 'n' });
  }
  if (pos === 'n') out.push({ word: `${word}al`, pos: 'a' });
  return out.filter((candidate) => hasWord(candidate.word, candidate.pos));
}

export interface FamilyMember {
  word: string;
  pos: WnPos;
}

/**
 * Họ từ: đi theo con trỏ phái sinh (+), "phát sinh từ tính từ" (\) và phân từ (<) tối đa 2 bước,
 * cộng thêm dạng có phụ tố quen thuộc. Chỉ giữ từ chung phần đầu với từ gốc để loại liên kết nghĩa xa.
 */
export function wordFamily(word: string, max = 14): FamilyMember[] {
  const root = word.trim().toLowerCase();
  if (!root || /\s/.test(root)) return [];
  const starts = baseForms(root);
  const seen = new Map<string, FamilyMember>();
  const add = (value: string, pos: WnPos) => {
    const key = `${value}|${pos}`;
    if (seen.has(key) || !/^[a-z-]+$/.test(value)) return false;
    seen.set(key, { word: value, pos });
    return true;
  };
  let frontier: FamilyMember[] = [];
  for (const start of starts) {
    add(start.lemma, start.pos);
    frontier.push({ word: start.lemma, pos: start.pos });
  }
  const lemma = starts[0]?.lemma ?? root;
  const minPrefix = Math.min(4, Math.max(3, lemma.length - 2));
  for (let depth = 0; depth < 2 && frontier.length; depth++) {
    const next: FamilyMember[] = [];
    for (const member of frontier) {
      for (const synset of synsets(member.word, member.pos)) {
        const position = synset.words.findIndex((value) => value.toLowerCase() === member.word);
        if (position < 0) continue;
        for (const pointer of synset.pointers) {
          if (!['+', '\\', '<'].includes(pointer.symbol) || pointer.source !== position + 1 || !pointer.target) continue;
          const target = readSynset(pointer.pos, pointer.offset).words[pointer.target - 1]?.toLowerCase();
          if (!target || commonPrefix(target, lemma) < minPrefix) continue;
          if (add(target, pointer.pos)) next.push({ word: target, pos: pointer.pos });
        }
      }
      for (const candidate of affixCandidates(member.word, member.pos)) {
        if (add(candidate.word, candidate.pos)) next.push(candidate);
      }
    }
    frontier = next;
  }
  // Bỏ phân từ thuần tuý (deciding, decided) — chỉ là dạng chia của động từ trong họ
  const verbs = [...seen.values()].filter((member) => member.pos === 'v').map((member) => member.word);
  const isInflection = (value: string) => verbs.some((verb) => value !== verb
    && [`${verb}ing`, `${verb.replace(/e$/, '')}ing`, `${verb}ed`, `${verb}d`, `${verb.replace(/y$/, 'i')}ed`].includes(value));
  return [...seen.values()]
    .filter((member) => !isInflection(member.word))
    .sort((a, b) => ALL_POS.indexOf(a.pos) - ALL_POS.indexOf(b.pos)
      || tagCount(b.word, b.pos) - tagCount(a.word, a.pos)
      || a.word.length - b.word.length)
    .slice(0, max);
}

export interface Sense {
  pos: WnPos;
  gloss: string;
  examples: string[];
  synonyms: string[];
}

/** Các nghĩa chính của từ (mỗi từ loại tối đa `perPos` nghĩa) cùng từ đồng nghĩa trong nghĩa đó. */
export function senses(word: string, perPos = 3): Sense[] {
  const key = word.trim().toLowerCase();
  const lemma = baseForms(key)[0]?.lemma ?? key;
  const stem = lemma.length > 4 ? lemma.slice(0, -1) : lemma;
  const mentionsLemma = (ex: string) => ex.toLowerCase().includes(stem);
  const out: Sense[] = [];
  for (const pos of ALL_POS) {
    for (const synset of synsets(lemma, pos).slice(0, perPos)) {
      // Chỉ giữ câu ví dụ có chứa chính từ đang tra (tránh ví dụ của từ đồng nghĩa như "program" cho "curriculum")
      const matchingExamples = synset.examples.filter(mentionsLemma);
      out.push({
        pos,
        gloss: synset.gloss,
        examples: matchingExamples,
        synonyms: synset.words.map((value) => value.toLowerCase()).filter((value) => value !== lemma),
      });
    }
  }
  // Từ loại phổ biến nhất lên trước
  return out.sort((a, b) => tagCount(lemma, b.pos) - tagCount(lemma, a.pos));
}

/** Từ đồng nghĩa trong các nghĩa phổ biến nhất, một từ đơn, không cùng gốc với từ đã cho. */
export function synonymsOf(word: string, max = 8): string[] {
  const key = word.trim().toLowerCase();
  const found = senses(key, 2)
    .flatMap((sense) => sense.synonyms)
    .filter((value) => /^[a-z-]+$/.test(value) && commonPrefix(value, key) < 4);
  return [...new Set(found)].slice(0, max);
}

let uncommon: string[] | null = null;

/** Tính từ / động từ một từ, rất ít nghĩa được gắn nhãn — nguồn "từ ít gặp" cho bài ước lượng vốn từ. */
export function uncommonWords(): readonly string[] {
  if (uncommon) return uncommon;
  uncommon = [];
  for (const [word, entry] of loadIndex()) {
    if (!/^[a-z]{6,11}$/.test(word) || !(entry.a || entry.v)) continue;
    const tagged = tagCount(word);
    if (tagged >= 1 && tagged <= 2) uncommon.push(word);
  }
  return uncommon;
}
