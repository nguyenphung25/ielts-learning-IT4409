import { all } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { optionalModule } from '../modules.ts';

export type PracticeMode = 'choice' | 'cloze' | 'listen' | 'spelling' | 'match';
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
  getTopicWords(slug: string, userId?: number): Array<{
    word: string;
    meaningVi: string;
    ipa: string;
    example: string;
  }>;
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

export function loadItems(
  userId: number,
  source: 'notebook' | 'topic',
  topicSlug?: string,
  filter: NotebookFilter = 'all',
): Item[] {
  if (source === 'topic') {
    if (!topicSlug) throw new HttpError(400, 'Vui lòng chọn một chủ đề');
    if (!topics) throw new HttpError(503, 'Tính năng chủ đề chưa được ghép vào ứng dụng');
    try {
      return topics.getTopicWords(topicSlug, userId).map((word) => ({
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

  return all<{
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
  ).map((row) => ({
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

export function buildQuestions(
  items: Item[],
  mode: PracticeMode,
  count = mode === 'match' ? 6 : 10,
): Question[] {
  if (!items.length) throw new HttpError(400, 'Chưa có từ vựng phù hợp để luyện tập');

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
