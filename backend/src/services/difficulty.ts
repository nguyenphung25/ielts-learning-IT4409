import { all } from '../db/index.ts';
import { cefrOfRank, frequencyBand, ieltsBand, ngslLemma, ngslRank, type Cefr } from '../lib/ngsl.ts';
import { baseForms } from '../lib/wordnet.ts';
import { lastResult } from './placement.ts';
import { getTranscript } from './transcript.ts';

// Độ khó video = độ phủ từ vựng. ~98% để hiểu thoải mái (Hu & Nation 2000), ~95% là đủ cho nghe hiểu
// (van Zeeland & Schmitt 2013).
const IGNORE = new Set(['um', 'uh', 'uhm', 'erm', 'er', 'hmm', 'mm', 'mhm', 'ah', 'oh', 'ooh', 'wow', 'yeah', 'yep', 'nope', 'okay', 'ok', 'hey', 'huh', 'aha', 'ha', 'haha', 'la', 'na', 'whoa', 'yay', 'gonna', 'wanna', 'gotta']);
const CONTRACTION_BASE: Record<string, string> = { ca: 'can', wo: 'will', sha: 'shall', ai: 'am' };
const LEVELS: Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
/** Hạng NGSL tối đa coi như đã biết theo trình độ của người học. */
const BASELINE: Record<Cefr, number> = { A1: 500, A2: 1000, B1: 2000, B2: Infinity, C1: Infinity };

export interface HardWord {
  word: string;
  count: number;
  band: string;
  inNotebook: boolean;
}

export interface VideoDifficulty {
  videoId: string;
  totalTokens: number;
  uniqueWords: number;
  ngslCoverage: number;
  knownCoverage: number;
  level: Cefr;
  band: string;
  userLevel: Cefr;
  label: 'easy' | 'fit' | 'hard';
  hardWords: HardWord[];
}

/** Tách lời thoại thành các từ để đếm, giữ cách viết hoa để nhận tên riêng. */
export function tokenize(text: string): { word: string; lowercase: boolean }[] {
  const out: { word: string; lowercase: boolean }[] = [];
  for (const raw of text.replace(/[’‘]/g, "'").split(/[^A-Za-z']+/)) {
    const trimmed = raw.replace(/^'+|'+$/g, '');
    if (!trimmed) continue;
    let word = trimmed.toLowerCase();
    const contraction = word.match(/^([a-z]+)(n't|'s|'re|'m|'ll|'ve|'d)$/);
    if (contraction) {
      word = contraction[2] === "n't" ? (CONTRACTION_BASE[contraction[1]] ?? contraction[1]) : contraction[1];
    }
    word = word.split("'")[0];
    if (!word || (word.length === 1 && word !== 'a' && word !== 'i') || IGNORE.has(word)) continue;
    out.push({ word, lowercase: trimmed[0] === trimmed[0].toLowerCase() });
  }
  return out;
}

const lemmaOf = (word: string) => ngslLemma(word) ?? baseForms(word)[0]?.lemma ?? word;

export async function getVideoDifficulty(userId: number, videoId: string): Promise<VideoDifficulty> {
  const { sentences } = await getTranscript(videoId);
  const counts = new Map<string, { count: number; lowercase: boolean }>();
  for (const sentence of sentences) {
    for (const [position, token] of tokenize(sentence.text).entries()) {
      const entry = counts.get(token.word) ?? { count: 0, lowercase: false };
      entry.count++;
      // Đầu câu luôn viết hoa nên không phải dấu hiệu của tên riêng
      entry.lowercase ||= token.lowercase || position === 0;
      counts.set(token.word, entry);
    }
  }

  const wordRows = await all<{ word: string; learned: boolean }>(
    'SELECT lower(word) AS word, (known = 1 OR state >= 2) AS learned FROM words WHERE user_id = ?',
    userId,
  );
  const notebook = new Map(wordRows.map((row) => [row.word, Boolean(row.learned)]));
  const userLevel = (await lastResult(userId))?.cefr ?? 'B1';

  let totalTokens = 0;
  let ngslTokens = 0;
  let knownTokens = 0;
  const byLevel: Record<Cefr, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0 };
  const hard = new Map<string, HardWord & { rank: number }>();

  for (const [word, { count, lowercase }] of counts) {
    const rank = ngslRank(word);
    const lemma = lemmaOf(word);
    const learned = notebook.get(word) ?? notebook.get(lemma);
    // Từ ngoài NGSL mà chỉ viết hoa giữa câu hoặc không có trong từ điển: tên riêng, không tính là từ khó
    const properNoun = rank === null && (!lowercase || !baseForms(word).length) && learned === undefined;
    totalTokens += count;
    if (rank !== null) ngslTokens += count;
    byLevel[cefrOfRank(rank)] += count;

    const known = learned ?? (properNoun || (rank !== null && rank <= BASELINE[userLevel]));
    if (known) {
      knownTokens += count;
      continue;
    }
    if (lemma.length <= 2 || properNoun) continue;
    const existing = hard.get(lemma);
    if (existing) {
      existing.count += count;
      continue;
    }
    hard.set(lemma, {
      word: lemma,
      count,
      band: frequencyBand(rank),
      inNotebook: learned !== undefined,
      rank: rank ?? Number.MAX_SAFE_INTEGER,
    });
  }

  // Trình độ của video: mức thấp nhất đạt độ phủ 95%
  let covered = 0;
  const level = LEVELS.find((item) => {
    covered += byLevel[item];
    return totalTokens > 0 && covered / totalTokens >= 0.95;
  }) ?? 'C1';

  const ratio = (value: number) => (totalTokens ? Math.round((value / totalTokens) * 1000) / 1000 : 0);
  const knownCoverage = ratio(knownTokens);
  return {
    videoId,
    totalTokens,
    uniqueWords: counts.size,
    ngslCoverage: ratio(ngslTokens),
    knownCoverage,
    level,
    band: ieltsBand(level),
    userLevel,
    label: knownCoverage >= 0.98 ? 'easy' : knownCoverage >= 0.95 ? 'fit' : 'hard',
    hardWords: [...hard.values()]
      .sort((a, b) => b.count - a.count || a.rank - b.rank)
      .slice(0, 20)
      .map(({ rank: _rank, ...item }) => item),
  };
}
