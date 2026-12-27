import { COLLOCATIONS } from '../data/collocations.ts';
import { UPGRADES } from '../data/upgrades.ts';
import { all } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { POS_NAME, senses, synonymsOf, tagCount, wordFamily } from '../lib/wordnet.ts';
import { optionalModule } from '../modules.ts';

export const PRACTICE_MODES = [
  'choice', 'cloze', 'listen', 'spelling', 'match', 'collocation', 'wordform', 'synonym', 'upgrade', 'mixed',
] as const;
export type PracticeMode = (typeof PRACTICE_MODES)[number];
export type NotebookFilter = 'all' | 'learning' | 'hard' | 'new';

const FILTER_SQL: Record<NotebookFilter, string> = {
  all: '',
  learning: ' AND state != 0',
  hard: ' AND lapses >= 2',
  new: ' AND state = 0',
};

export interface Item {
  wordId: number | null;
  word: string;
  meaningVi: string;
  ipa: string;
  audio: string;
  sentence: string;
}

interface TopicService {
  getTopicWords(slug: string, userId?: number): Promise<Array<{
    word: string;
    meaningVi: string;
    ipa: string;
    example: string;
  }>>;
  TopicNotFoundError?: new (message: string) => Error;
}

const topics = await optionalModule<TopicService>('services/topics');

export function shuffle<T>(values: T[], random = Math.random): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export function makeCloze(sentence: string, word: string): string | null {
  if (!word) return null;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(^|[^\\p{L}\\p{N}_])(${escaped})(?=$|[^\\p{L}\\p{N}_])`, 'iu');
  return match.test(sentence) ? sentence.replace(match, '$1____') : null;
}

function distractors(pool: string[], answer: string, count: number): string[] {
  const normalizedAnswer = answer.trim().toLocaleLowerCase();
  const unique = [...new Map(
    pool
      .filter((value) => value.trim() && value.trim().toLocaleLowerCase() !== normalizedAnswer)
      .map((value) => [value.trim().toLocaleLowerCase(), value.trim()]),
  ).values()];
  return shuffle(unique).slice(0, count);
}

export async function loadItems(
  userId: number,
  source: 'notebook' | 'topic',
  topicSlug?: string,
  filter: NotebookFilter = 'all',
): Promise<Item[]> {
  if (source === 'topic') {
    if (!topicSlug) throw new HttpError(400, 'Vui lòng chọn một chủ đề');
    if (!topics) throw new HttpError(503, 'Tính năng chủ đề chưa được ghép vào ứng dụng');
    try {
      return (await topics.getTopicWords(topicSlug, userId)).map((word) => ({
        wordId: null,
        word: word.word,
        meaningVi: word.meaningVi,
        ipa: word.ipa,
        audio: '',
        sentence: word.example,
      }));
    } catch (error) {
      if (topics.TopicNotFoundError && error instanceof topics.TopicNotFoundError) {
        throw new HttpError(404, error.message);
      }
      throw error;
    }
  }

  return (await all<{
    id: number;
    word: string;
    meaning_vi: string;
    ipa: string;
    audio: string;
    sentence: string;
  }>(
    `SELECT id, word, meaning_vi, ipa, audio, sentence
     FROM words WHERE user_id = ? AND trim(meaning_vi) != '' AND known = 0${FILTER_SQL[filter]}`,
    userId,
  )).map((row) => ({
    wordId: row.id,
    word: row.word,
    meaningVi: row.meaning_vi,
    ipa: row.ipa,
    audio: row.audio,
    sentence: row.sentence,
  }));
}

export interface Question {
  key: string;
  wordId: number | null;
  mode: PracticeMode;
  word: string;
  ipa: string;
  audio: string;
  prompt: string;
  hint: string;
  options: string[];
  answer: string;
  /** Giải thích hiện sau khi trả lời */
  explain?: string;
}

/** Giữ chữ cái đầu (và chữ cuối nếu từ dài hơn 3 chữ), ẩn các chữ còn lại */
export function maskWord(word: string): string {
  return word.trim().split(/\s+/).map((part) => {
    const letters = [...part];
    return letters
      .map((letter, index) => {
        const keep = index === 0
          || (letters.length > 3 && index === letters.length - 1)
          || !/[\p{L}\p{N}]/u.test(letter);
        return keep ? letter : '_';
      })
      .join(' ');
  }).join('   ');
}

/** Mỗi từ và mỗi nghĩa chỉ xuất hiện một lần để việc ghép cặp không mơ hồ */
function uniquePairs(items: Item[]): Item[] {
  const words = new Set<string>();
  const meanings = new Set<string>();
  return shuffle(items).filter((item) => {
    const word = item.word.trim().toLocaleLowerCase();
    const meaning = item.meaningVi.trim().toLocaleLowerCase();
    if (!word || !meaning || words.has(word) || meanings.has(meaning)) return false;
    words.add(word);
    meanings.add(meaning);
    return true;
  });
}

const normalize = (value: string) => value.trim().toLocaleLowerCase();

function notebookIndex(items: Item[]): Map<string, Item> {
  return new Map(items.map((item) => [normalize(item.word), item]));
}

/** Collocation có từ đang được học được đưa lên trước. */
function collocationQuestions(items: Item[], count: number): Question[] {
  const known = notebookIndex(items);
  const related = (entry: (typeof COLLOCATIONS)[number]) =>
    known.has(entry.answer) || entry.partner.split(' ').some((part) => known.has(part));
  return shuffle(COLLOCATIONS)
    .sort((a, b) => Number(related(b)) - Number(related(a)))
    .slice(0, count)
    .map((entry, index) => {
      const item = known.get(entry.answer);
      const also = entry.also?.length
        ? ` Cũng nói: ${entry.also.map((word) => `${word} ${entry.partner}`).join(', ')}.`
        : '';
      return {
        key: `${index}-${entry.answer} ${entry.partner}`,
        wordId: item?.wordId ?? null,
        mode: 'collocation' as const,
        word: entry.answer,
        ipa: item?.ipa ?? '',
        audio: item?.audio ?? '',
        prompt: entry.example.replace(/\{[^}]+\}/, '____'),
        hint: entry.vi,
        options: shuffle([entry.answer, ...entry.wrong]),
        answer: entry.answer,
        explain: `${entry.answer} ${entry.partner} = ${entry.vi}.${also}${entry.note ? ` ${entry.note}` : ''}`,
      };
    });
}

/** Chọn từ hay hơn thay cho từ cơ bản (đánh dấu [[…]] trong câu). */
function upgradeQuestions(items: Item[], count: number): Question[] {
  const known = notebookIndex(items);
  const sentences = UPGRADES.flatMap((entry) => entry.sentences.map((sentence) => ({ entry, sentence })));
  return shuffle(sentences).slice(0, count).map(({ entry, sentence }, index) => {
    const answer = shuffle(sentence.fits)[0];
    const excluded = new Set([...sentence.fits, ...entry.upgrades.map((upgrade) => upgrade.word)]);
    const others = shuffle(UPGRADES.filter((other) => other.group !== entry.group))
      .sort((a, b) => Number(b.pos === entry.pos) - Number(a.pos === entry.pos))
      .flatMap((other) => other.upgrades.map((upgrade) => upgrade.word));
    const wrong = [...new Set(others)].filter((word) => !excluded.has(word)).slice(0, 3);
    const item = known.get(answer);
    return {
      key: `${index}-${entry.basic}`,
      wordId: item?.wordId ?? null,
      mode: 'upgrade' as const,
      word: answer,
      ipa: item?.ipa ?? '',
      audio: item?.audio ?? '',
      prompt: sentence.text,
      hint: entry.upgrades.find((upgrade) => upgrade.word === answer)?.vi ?? '',
      options: shuffle([answer, ...wrong]),
      answer,
      explain: entry.upgrades.map((upgrade) => `${upgrade.word} (${upgrade.vi}): ${upgrade.note}`).join('\n'),
    };
  });
}

/** Điền một dạng trong họ từ (decide → decision) vào câu ví dụ. */
function wordFormQuestions(items: Item[], count: number): Question[] {
  const questions: Question[] = [];
  for (const item of shuffle(items)) {
    if (questions.length >= count) break;
    const root = normalize(item.word);
    const family = wordFamily(root);
    for (const member of shuffle(family)) {
      const base = family.find((other) => other.word !== member.word && other.pos !== member.pos && other.pos !== 'r');
      if (!base) continue;
      const examples = [item.sentence, ...senses(member.word, 2).flatMap((sense) => sense.examples)];
      const prompt = examples
        .filter((sentence) => sentence.split(' ').length >= 4 && sentence.length <= 220)
        .map((sentence) => makeCloze(sentence, member.word))
        // Câu còn chứa đáp án ở chỗ khác thì lộ đáp án
        .find((cloze) => cloze !== null && makeCloze(cloze, member.word) === null);
      if (!prompt) continue;
      questions.push({
        key: `${questions.length}-${item.wordId ?? item.word}`,
        wordId: member.word === root ? item.wordId : null,
        mode: 'wordform',
        word: member.word,
        ipa: '',
        audio: '',
        prompt,
        hint: `Dạng đúng của ${base.word.toUpperCase()} (cần ${POS_NAME[member.pos]})`,
        options: [],
        answer: member.word,
        explain: `Họ từ: ${family.map((other) => `${other.word} (${POS_NAME[other.pos]})`).join(' · ')}`,
      });
      break;
    }
  }
  return questions;
}

/** Cặp từ – từ đồng nghĩa phổ biến theo WordNet, mỗi từ chỉ xuất hiện một lần. */
function synonymQuestions(items: Item[], count: number): Question[] {
  const used = new Set<string>();
  const questions: Question[] = [];
  for (const item of shuffle(items)) {
    if (questions.length >= Math.min(8, Math.max(4, count))) break;
    const word = normalize(item.word);
    const synonym = synonymsOf(word).find((value) => tagCount(value) >= 3 && !used.has(value));
    if (!synonym || used.has(word)) continue;
    used.add(word).add(synonym);
    questions.push({
      key: `${questions.length}-${item.wordId ?? item.word}`,
      // Không nhớ từ đồng nghĩa không có nghĩa là đã quên từ gốc
      wordId: null,
      mode: 'synonym',
      word: item.word,
      ipa: item.ipa,
      audio: item.audio,
      prompt: item.word,
      hint: synonym,
      options: [],
      answer: synonym,
    });
  }
  if (questions.length < 4) throw new HttpError(400, 'Cần ít nhất 4 từ có từ đồng nghĩa phổ biến để ghép cặp');
  return questions;
}

/** Trộn xen kẽ các dạng trả lời từng câu; dạng nào không đủ dữ liệu thì bỏ qua. */
function mixedQuestions(items: Item[], count: number): Question[] {
  const modes = ['choice', 'cloze', 'listen', 'spelling', 'collocation', 'wordform', 'upgrade'] as const;
  const perMode = Math.ceil(count / 2);
  const groups = shuffle([...modes]).map((mode) => {
    try {
      return buildQuestions(items, mode, perMode);
    } catch (error) {
      if (error instanceof HttpError) return [];
      throw error;
    }
  });
  const mixed: Question[] = [];
  for (let round = 0; round < perMode; round++) {
    for (const group of groups) {
      if (group[round]) mixed.push({ ...group[round], key: `${group[round].mode}-${group[round].key}` });
    }
  }
  return shuffle(mixed.slice(0, count));
}

export function buildQuestions(
  items: Item[],
  mode: PracticeMode,
  count = mode === 'match' ? 6 : 10,
): Question[] {
  // Ba dạng này có ngân hàng câu soạn sẵn nên dùng được cả khi sổ từ còn trống
  if (mode === 'collocation') return collocationQuestions(items, count);
  if (mode === 'upgrade') return upgradeQuestions(items, count);
  if (mode === 'mixed') return mixedQuestions(items, count);

  if (!items.length) throw new HttpError(400, 'Chưa có từ vựng phù hợp để luyện tập');
  if (mode === 'synonym') return synonymQuestions(items, count);
  if (mode === 'wordform') {
    const questions = wordFormQuestions(items, count);
    if (!questions.length) throw new HttpError(400, 'Chưa có từ nào đủ họ từ và câu ví dụ để luyện dạng từ');
    return questions;
  }

  let candidates = items;
  let size = count;
  if (mode === 'cloze') candidates = items.filter((item) => makeCloze(item.sentence, item.word) !== null);
  if (mode === 'spelling') candidates = items.filter((item) => item.meaningVi.trim());
  if (mode === 'match') {
    candidates = uniquePairs(items);
    if (candidates.length < 4) throw new HttpError(400, 'Cần ít nhất 4 cặp từ – nghĩa khác nhau để ghép cặp');
    size = Math.min(8, Math.max(4, count));
  }
  if (!candidates.length) {
    if (mode === 'spelling') throw new HttpError(400, 'Chưa có từ nào có nghĩa tiếng Việt để luyện chính tả');
    throw new HttpError(400, 'Chưa có từ nào có câu ví dụ chứa chính từ đó để điền từ');
  }

  if (mode === 'choice') {
    const meanings = new Set(items.map((item) => item.meaningVi.trim().toLocaleLowerCase()).filter(Boolean));
    if (meanings.size < 4) {
      throw new HttpError(400, 'Cần ít nhất 4 nghĩa khác nhau để tạo câu trắc nghiệm');
    }
  }
  if (mode === 'cloze') {
    const words = new Set(items.map((item) => item.word.trim().toLocaleLowerCase()).filter(Boolean));
    if (words.size < 4) throw new HttpError(400, 'Cần ít nhất 4 từ khác nhau để tạo câu điền từ');
  }

  return shuffle(candidates).slice(0, size).map((item, index) => {
    const base = {
      key: `${index}-${item.wordId ?? item.word}`,
      wordId: item.wordId,
      mode,
      word: item.word,
      ipa: item.ipa,
      audio: item.audio,
      hint: item.meaningVi,
    };

    if (mode === 'choice') {
      const options = shuffle([
        item.meaningVi,
        ...distractors(items.map(({ meaningVi }) => meaningVi), item.meaningVi, 3),
      ]);
      if (options.length < 4) throw new HttpError(400, 'Không đủ nghĩa khác nhau để tạo 4 lựa chọn');
      return { ...base, prompt: item.word, options, answer: item.meaningVi };
    }

    if (mode === 'cloze') {
      const prompt = makeCloze(item.sentence, item.word);
      if (!prompt) throw new Error('Cloze candidate no longer matches its sentence');
      const options = shuffle([
        item.word,
        ...distractors(items.map(({ word }) => word), item.word, 3),
      ]);
      if (options.length < 4) throw new HttpError(400, 'Không đủ từ khác nhau để tạo 4 lựa chọn');
      return { ...base, prompt, options, answer: item.word };
    }

    if (mode === 'spelling') {
      return { ...base, prompt: item.meaningVi, hint: maskWord(item.word), options: [], answer: item.word };
    }

    if (mode === 'match') {
      return { ...base, prompt: item.word, options: [], answer: item.meaningVi };
    }

    return { ...base, prompt: '', options: [], answer: item.word };
  });
}
