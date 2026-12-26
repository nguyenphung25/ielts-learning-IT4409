import { PSEUDOWORDS } from '../data/pseudowords.ts';
import { all, get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { ieltsBand, ngslLemma, ngslLemmaRank, ngslLemmas, ngslRank, type Cefr } from '../lib/ngsl.ts';
import { baseForms, uncommonWords } from '../lib/wordnet.ts';
import { shuffle } from './practice.ts';

// Bài test dạng "Biết / Không biết" có trộn từ giả (Meara & Buxton 1987; LexTALE).
// Điểm nhóm = (tỉ lệ biết − tỉ lệ từ giả) / (1 − tỉ lệ từ giả) để trừ phần đoán mò.
export type BandKey = 'b1' | 'b2' | 'b3' | 'b4' | 'b5';

export const BANDS: { key: BandKey; label: string; size: number }[] = [
  { key: 'b1', label: '1.000 từ phổ biến nhất', size: 1000 },
  { key: 'b2', label: '1.001–2.000', size: 1000 },
  { key: 'b3', label: '2.001–2.800 (hết NGSL)', size: 809 },
  { key: 'b4', label: 'Từ học thuật / chủ đề thường gặp', size: 2000 },
  { key: 'b5', label: 'Từ ít gặp hơn', size: 3000 },
];

const PER_BAND = 8;
const PSEUDO_COUNT = 12;
const PSEUDO = new Set(PSEUDOWORDS.map((word) => word.toLowerCase()));

export interface Answer {
  word: string;
  known: boolean;
}

export interface BandScore {
  key: BandKey;
  label: string;
  size: number;
  known: number;
  total: number;
  corrected: number;
}

export interface PlacementResult {
  estVocab: number;
  cefr: Cefr;
  band: string;
  realYes: number;
  pseudoYes: number;
  pseudoTotal: number;
  falseAlarm: number;
  bands: BandScore[];
  warning: string | null;
  createdAt: string;
}

/** Từ đơn ngoài NGSL lấy từ bộ chủ đề dùng chung (bộ riêng của người học không thành đề của người khác). */
function topicPool(): string[] {
  return all<{ word: string }>(
    `SELECT DISTINCT lower(tw.word) AS word FROM topic_words tw
     JOIN topics t ON t.id = tw.topic_id WHERE t.user_id IS NULL`,
  ).map((row) => row.word).filter((word) => /^[a-z]{4,}$/.test(word) && ngslRank(word) === null);
}

const outsideNgsl = (word: string) =>
  ngslRank(word) === null && baseForms(word).every((form) => ngslRank(form.lemma) === null);

export function createTest() {
  // Bỏ hư từ ngắn (the, and…) — ai cũng biết, không đo được gì
  const lemmas = ngslLemmas().filter((item) => /^[a-z]{4,}$/.test(item.word));
  const pick = (from: number, to: number) =>
    shuffle(lemmas.filter((item) => item.rank >= from && item.rank <= to)).slice(0, PER_BAND).map((item) => item.word);
  const pool = topicPool();
  const taken = new Set(pool);
  const uncommon: string[] = [];
  for (const word of shuffle([...uncommonWords()])) {
    if (uncommon.length === PER_BAND) break;
    if (!taken.has(word) && !PSEUDO.has(word) && outsideNgsl(word)) uncommon.push(word);
  }
  const words = [
    ...pick(150, 1000),
    ...pick(1001, 2000),
    ...pick(2001, 2809),
    ...shuffle(pool).slice(0, PER_BAND),
    ...uncommon,
    ...shuffle(PSEUDOWORDS).slice(0, PSEUDO_COUNT),
  ];
  return { items: shuffle(words) };
}

function bandOfWord(word: string, academic: Set<string>, uncommon: Set<string>): BandKey | 'pseudo' | null {
  if (PSEUDO.has(word)) return 'pseudo';
  const rank = ngslLemma(word) ? ngslLemmaRank(word) : null;
  if (rank !== null && rank > 0) return rank <= 1000 ? 'b1' : rank <= 2000 ? 'b2' : 'b3';
  if (academic.has(word)) return 'b4';
  return uncommon.has(word) ? 'b5' : null;
}

export function scoreAnswers(answers: { band: BandKey | 'pseudo'; known: boolean }[]) {
  const pseudo = answers.filter((answer) => answer.band === 'pseudo');
  const pseudoYes = pseudo.filter((answer) => answer.known).length;
  const falseAlarm = pseudo.length ? pseudoYes / pseudo.length : 0;
  const bands: BandScore[] = BANDS.map((band) => {
    const items = answers.filter((answer) => answer.band === band.key);
    const known = items.filter((answer) => answer.known).length;
    const hit = items.length ? known / items.length : 0;
    const corrected = falseAlarm >= 1 ? 0 : Math.max(0, (hit - falseAlarm) / (1 - falseAlarm));
    return { ...band, known, total: items.length, corrected: Math.round(corrected * 100) / 100 };
  });
  const score = Object.fromEntries(bands.map((band) => [band.key, band.corrected])) as Record<BandKey, number>;
  let cefr: Cefr = score.b1 < 0.5 ? 'A1' : 'A2';
  if (score.b1 >= 0.8 && score.b2 >= 0.8) cefr = 'B1';
  if (cefr === 'B1' && score.b3 >= 0.8 && score.b4 >= 0.7) cefr = 'B2';
  if (cefr === 'B2' && score.b5 >= 0.7) cefr = 'C1';
  return {
    estVocab: Math.round(bands.reduce((sum, band) => sum + band.corrected * band.size, 0) / 100) * 100,
    cefr,
    band: ieltsBand(cefr),
    realYes: bands.reduce((sum, band) => sum + band.known, 0),
    pseudoYes,
    pseudoTotal: pseudo.length,
    falseAlarm: Math.round(falseAlarm * 100) / 100,
    bands,
    warning: falseAlarm > 0.25
      ? 'Bạn chọn “Biết” cho khá nhiều từ không có thật — hãy chỉ chọn khi chắc chắn hiểu nghĩa. Kết quả có thể chưa chính xác.'
      : null,
  };
}

export function submitResult(userId: number, answers: Answer[]): PlacementResult {
  const academic = new Set(topicPool());
  const uncommon = new Set(uncommonWords().filter((word) => !academic.has(word)));
  const unique = new Map(answers.map((answer) => [answer.word.trim().toLowerCase(), answer.known]));
  const graded: { band: BandKey | 'pseudo'; known: boolean }[] = [];
  for (const [word, known] of unique) {
    const band = bandOfWord(word, academic, uncommon);
    if (band) graded.push({ band, known });
  }
  if (graded.filter((answer) => answer.band !== 'pseudo').length < 10) {
    throw new HttpError(400, 'Câu trả lời không khớp đề kiểm tra, hãy làm lại bài');
  }
  const result = scoreAnswers(graded);
  const inserted = run(
    `INSERT INTO placement_results (user_id, est_vocab, cefr, band, real_yes, pseudo_yes, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    userId,
    result.estVocab,
    result.cefr,
    result.band,
    result.realYes,
    result.pseudoYes,
    JSON.stringify({
      bands: result.bands,
      pseudoTotal: result.pseudoTotal,
      falseAlarm: result.falseAlarm,
      warning: result.warning,
    }),
  );
  const row = get<{ created_at: string }>(
    'SELECT created_at FROM placement_results WHERE id = ?',
    Number(inserted.lastInsertRowid),
  )!;
  return { ...result, createdAt: row.created_at };
}

export function lastResult(userId: number): PlacementResult | null {
  const row = get<{
    est_vocab: number;
    cefr: Cefr;
    band: string;
    real_yes: number;
    pseudo_yes: number;
    details_json: string;
    created_at: string;
  }>('SELECT * FROM placement_results WHERE user_id = ? ORDER BY id DESC LIMIT 1', userId);
  if (!row) return null;
  const details = JSON.parse(row.details_json) as Pick<PlacementResult, 'bands' | 'pseudoTotal' | 'falseAlarm' | 'warning'>;
  return {
    estVocab: row.est_vocab,
    cefr: row.cefr,
    band: row.band,
    realYes: row.real_yes,
    pseudoYes: row.pseudo_yes,
    ...details,
    createdAt: row.created_at,
  };
}
