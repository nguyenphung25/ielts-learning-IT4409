import { all, get, run, tx } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { localDay } from '../lib/time.ts';
import { addXp, XP } from './activity.ts';

export type SpeakingSource = 'words' | 'phrases' | 'topic';
export type TargetType = 'word' | 'phrase' | 'topic';

export interface SpeakingItem {
  targetType: TargetType;
  targetText: string;
  meaningVi: string;
  ipa: string;
  audio: string;
  sentence: string;
}

const DEFAULT_COUNT = 8;

// Ít lần nói đúng nhất được luyện trước
const PRACTISED = `(SELECT COUNT(*) FROM speaking_attempts a
  WHERE a.user_id = ? AND a.matched = 1 AND a.target_text = `;

async function notebookWords(userId: number, count: number): Promise<SpeakingItem[]> {
  return all<SpeakingItem>(
    `SELECT 'word' AS "targetType", w.word AS "targetText", w.meaning_vi AS "meaningVi", w.ipa, w.audio, w.sentence
     FROM words w WHERE w.user_id = ? AND w.known = 0
     ORDER BY ${PRACTISED}w.word), random() LIMIT ?`,
    userId, userId, count,
  );
}

async function notebookPhrases(userId: number, count: number): Promise<SpeakingItem[]> {
  return all<SpeakingItem>(
    `SELECT 'phrase' AS "targetType", p.phrase AS "targetText", p.meaning_vi AS "meaningVi", '' AS ipa, '' AS audio, p.sentence
     FROM phrases p WHERE p.user_id = ?
     ORDER BY ${PRACTISED}p.phrase), random() LIMIT ?`,
    userId, userId, count,
  );
}

async function topicWords(userId: number, count: number, slug?: string): Promise<SpeakingItem[]> {
  if (slug && !(await get('SELECT 1 FROM topics WHERE slug = ? AND (user_id IS NULL OR user_id = ?)', slug, userId))) {
    throw new HttpError(404, 'Không có chủ đề này');
  }
  return all<SpeakingItem>(
    `SELECT 'topic' AS "targetType", w.word AS "targetText", w.meaning_vi AS "meaningVi", w.ipa, '' AS audio,
       w.example AS sentence
     FROM topic_words w JOIN topics t ON t.id = w.topic_id
     WHERE ${slug ? 't.slug = ? AND (t.user_id IS NULL OR t.user_id = ?)' : 't.user_id IS NULL'}
     ORDER BY ${PRACTISED}w.word), random() LIMIT ?`,
    // Thứ tự tham số theo đúng thứ tự dấu ? trong câu lệnh
    ...(slug ? [slug, userId, userId, count] : [userId, count]),
  );
}

export async function createSpeakingSession(
  userId: number,
  input: { source?: SpeakingSource; topicSlug?: string; count?: number } = {},
) {
  const requested = input.source ?? 'words';
  const count = input.count ?? DEFAULT_COUNT;
  let items = requested === 'words' ? await notebookWords(userId, count)
    : requested === 'phrases' ? await notebookPhrases(userId, count)
      : await topicWords(userId, count, input.topicSlug);
  const fallback = !items.length && requested !== 'topic';
  if (fallback) items = await topicWords(userId, count);
  return { source: fallback ? 'topic' as const : requested, fallback, items };
}

const IRREGULAR = [
  'be am is are was were been', 'become became', 'begin began begun', 'break broke broken', 'bring brought',
  'build built', 'buy bought', 'catch caught', 'choose chose chosen', 'come came', 'do does did done', 'draw drew drawn',
  'drive drove driven', 'eat ate eaten', 'fall fell fallen', 'feel felt', 'find found', 'forget forgot forgotten',
  'get got gotten', 'give gave given', 'go goes went gone', 'grow grew grown', 'have has had', 'hear heard', 'hold held',
  'keep kept', 'know knew known', 'lead led', 'leave left', 'lose lost', 'make made', 'mean meant', 'meet met',
  'pay paid', 'rise rose risen', 'run ran', 'say said', 'see saw seen', 'sell sold', 'send sent', 'speak spoke spoken',
  'spend spent', 'stand stood', 'take took taken', 'teach taught', 'tell told', 'think thought',
  'understand understood', 'win won', 'write wrote written', 'child children', 'person people', 'man men', 'woman women',
].map((group) => group.split(' '));

/** Các dạng chấp nhận được của một từ đích: -s/-es/-ed/-ing, y→ies, gấp đôi phụ âm, bất quy tắc. */
function formsOf(word: string): Set<string> {
  const forms = new Set([word]);
  for (const group of IRREGULAR) if (group.includes(word)) for (const form of group) forms.add(form);
  if (word.length < 3) return forms;
  const add = (...values: string[]) => values.forEach((value) => forms.add(value));
  add(`${word}s`, `${word}es`, `${word}'s`);
  if (word.endsWith('e')) add(`${word}d`, `${word.slice(0, -1)}ing`);
  else if (/[^aeiou]y$/.test(word)) add(`${word.slice(0, -1)}ies`, `${word.slice(0, -1)}ied`, `${word}ing`);
  else {
    add(`${word}ed`, `${word}ing`);
    if (/[^aeiou][aeiou][^aeiouwxy]$/.test(word)) add(`${word}${word.at(-1)}ed`, `${word}${word.at(-1)}ing`);
  }
  return forms;
}

const tokens = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'")
  .split(/[^\p{L}\p{N}']+/u)
  .map((token) => token.replace(/^'+|'+$/g, ''))
  .filter(Boolean);

/** Mẫu câu có chỗ trống ("so ... that") thì từng phần phải liền nhau và đúng thứ tự. */
export function matchTarget(target: string, spoken: string): { matched: boolean; score: number } {
  const said = tokens(spoken);
  const parts = target.split(/\.{2,}|…/).map((part) => tokens(part).map(formsOf)).filter((part) => part.length);
  const wanted = parts.flat();
  if (!wanted.length) return { matched: false, score: 0 };

  let from = 0;
  const matched = parts.every((part) => {
    for (let start = from; start + part.length <= said.length; start++) {
      if (part.every((forms, offset) => forms.has(said[start + offset]))) {
        from = start + part.length;
        return true;
      }
    }
    return false;
  });
  if (matched) return { matched, score: 1 };
  const found = wanted.filter((forms) => said.some((token) => forms.has(token))).length;
  return { matched, score: Math.min(0.9, Math.round((found / wanted.length) * 100) / 100) };
}

const TARGET_EXISTS: Record<TargetType, string> = {
  word: 'SELECT 1 FROM words WHERE word = ? AND user_id = ?',
  phrase: 'SELECT 1 FROM phrases WHERE phrase = ? AND user_id = ?',
  topic: `SELECT 1 FROM topic_words w JOIN topics t ON t.id = w.topic_id
    WHERE w.word = ? AND (t.user_id IS NULL OR t.user_id = ?)`,
};

export async function recordSpeakingAttempt(
  userId: number,
  input: { targetType: TargetType; targetText: string; spoken: string },
) {
  const spoken = input.spoken.trim();
  if (!spoken) throw new HttpError(400, 'Chưa nghe thấy câu trả lời — hãy thử lại');
  return tx(async () => {
    // Chỉ nhận mục có thật của người dùng, tránh tự bịa đích để lấy XP
    if (!(await get(TARGET_EXISTS[input.targetType], input.targetText, userId))) {
      throw new HttpError(404, 'Không tìm thấy mục cần luyện');
    }
    const { matched, score } = matchTarget(input.targetText, spoken);
    // Mỗi mục chỉ cộng XP một lần mỗi ngày (giờ Việt Nam)
    const rewarded = await get(
      `SELECT 1 FROM speaking_attempts WHERE user_id = ? AND target_type = ? AND target_text = ? AND matched = 1
         AND to_char((created_at::timestamp AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') = ?`,
      userId, input.targetType, input.targetText, localDay(),
    );
    await run(
      `INSERT INTO speaking_attempts (user_id, target_type, target_text, spoken, matched, score)
       VALUES (?, ?, ?, ?, ?, ?)`,
      userId, input.targetType, input.targetText, spoken, matched ? 1 : 0, score,
    );
    const xp = matched && !rewarded ? XP.shadowSentence : 0;
    // Không cộng vào cột 'shadow' của video để tránh làm tick nhầm bước Nói đuổi (Shadowing)
    if (xp) await addXp(userId, xp);
    return { matched, score, xp };
  });
}

export async function speakingStats(userId: number) {
  const totals = (await get<{ total: number; matched: number }>(
    'SELECT COUNT(*) AS total, COALESCE(SUM(matched), 0) AS matched FROM speaking_attempts WHERE user_id = ?',
    userId,
  ))!;
  const recent = await all<{
    id: number; targetType: TargetType; targetText: string; spoken: string; matched: number; score: number; createdAt: string;
  }>(
    `SELECT id, target_type AS "targetType", target_text AS "targetText", spoken, matched, score, created_at AS "createdAt"
     FROM speaking_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 10`,
    userId,
  );
  return {
    total: totals.total,
    matched: totals.matched,
    accuracy: totals.total ? Math.round((totals.matched / totals.total) * 100) : 0,
    recent: recent.map((row) => ({ ...row, matched: row.matched === 1 })),
  };
}
