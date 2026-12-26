import { all, get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp, XP } from './activity.ts';
import { translate } from './translate.ts';

export interface WordRow {
  id: number;
  user_id: number;
  word: string;
  meaning_vi: string;
  ipa: string;
  audio: string;
  pos: string;
  definition: string;
  sentence: string;
  sentence_vi: string;
  video_id: string | null;
  video_time: number | null;
  source: 'video' | 'manual' | 'topic';
  note: string;
  known: number;
  state: number;
  due: string;
  created_at: string;
}

/** Chuyển dữ liệu cột snake_case từ SQLite sang camelCase cho frontend. */
export function toWord(r: WordRow) {
  return {
    id: r.id,
    word: r.word,
    meaningVi: r.meaning_vi,
    ipa: r.ipa,
    audio: r.audio,
    pos: r.pos,
    definition: r.definition,
    sentence: r.sentence,
    sentenceVi: r.sentence_vi,
    videoId: r.video_id,
    videoTime: r.video_time,
    source: r.source,
    note: r.note,
    status: r.known ? 'known' : r.state === 0 ? 'new' : 'learning',
    due: r.due,
    createdAt: r.created_at,
  } as const;
}

export interface SaveWordInput {
  word: string;
  meaningVi?: string;
  ipa?: string;
  audio?: string;
  pos?: string;
  definition?: string;
  sentence?: string;
  sentenceVi?: string;
  videoId?: string;
  videoTime?: number;
  source?: 'video' | 'manual' | 'topic';
}

export function findWord(userId: number, word: string) {
  return get<WordRow>('SELECT * FROM words WHERE user_id = ? AND word = ?', userId, word.toLowerCase().trim());
}

/** Lưu từ vào sổ của người dùng; nếu đã có thì không tạo trùng và trả về created: false. */
export function saveWord(userId: number, input: SaveWordInput) {
  const word = input.word.toLowerCase().trim();
  if (!word) throw new HttpError(400, 'Thiếu từ');

  const existing = findWord(userId, word);
  if (existing) return { word: toWord(existing), created: false };

  const r = run(
    `INSERT INTO words (user_id, word, meaning_vi, ipa, audio, pos, definition, sentence, sentence_vi, video_id, video_time, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    userId,
    word,
    input.meaningVi ?? '',
    input.ipa ?? '',
    input.audio ?? '',
    input.pos ?? '',
    input.definition ?? '',
    input.sentence ?? '',
    input.sentenceVi ?? '',
    input.videoId ?? null,
    input.videoTime ?? null,
    input.source ?? 'video',
  );
  addXp(userId, XP.newWord, 'new_words');
  const row = get<WordRow>('SELECT * FROM words WHERE id = ?', Number(r.lastInsertRowid))!;
  return { word: toWord(row), created: true };
}

const SORTS = {
  newest: 'created_at DESC',
  az: 'word ASC',
  due: 'due ASC',
} as const;

export function listWords(
  userId: number,
  p: { q?: string; status?: 'new' | 'learning' | 'known'; sort?: keyof typeof SORTS; source?: WordRow['source'] },
) {
  const where = ['user_id = ?'];
  const params: (string | number)[] = [userId];

  if (p.q) {
    where.push('(word LIKE ? OR meaning_vi LIKE ?)');
    params.push(`%${p.q}%`, `%${p.q}%`);
  }
  if (p.status === 'new') where.push('known = 0 AND state = 0');
  if (p.status === 'learning') where.push('known = 0 AND state > 0');
  if (p.status === 'known') where.push('known = 1');
  if (p.source) {
    where.push('source = ?');
    params.push(p.source);
  }

  // ORDER BY lấy từ bảng SORTS cố định để tránh SQL injection
  const order = SORTS[p.sort ?? 'newest'];
  const rows = all<WordRow>(
    `SELECT * FROM words WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 500`,
    ...params,
  );
  return { items: rows.map(toWord), total: rows.length };
}

export function updateWord(
  userId: number,
  id: number,
  p: { meaningVi?: string; note?: string; known?: boolean },
) {
  const row = get<WordRow>('SELECT * FROM words WHERE id = ? AND user_id = ?', id, userId);
  if (!row) throw new HttpError(404, 'Không tìm thấy từ');

  run(
    'UPDATE words SET meaning_vi = ?, note = ?, known = ? WHERE id = ? AND user_id = ?',
    p.meaningVi ?? row.meaning_vi,
    p.note ?? row.note,
    p.known === undefined ? row.known : p.known ? 1 : 0,
    id,
    userId,
  );
  return toWord(get<WordRow>('SELECT * FROM words WHERE id = ?', id)!);
}

export function deleteWord(userId: number, id: number) {
  // Luôn kèm user_id để không cho xoá từ của người dùng khác
  const r = run('DELETE FROM words WHERE id = ? AND user_id = ?', id, userId);
  if (!r.changes) throw new HttpError(404, 'Không tìm thấy từ');
}

interface PhraseRow {
  id: number;
  phrase: string;
  meaning_vi: string;
  note: string;
  sentence: string;
  video_id: string | null;
  video_time: number | null;
  created_at: string;
}

function toPhrase(r: PhraseRow) {
  return {
    id: r.id,
    phrase: r.phrase,
    meaningVi: r.meaning_vi,
    note: r.note,
    sentence: r.sentence,
    videoId: r.video_id,
    videoTime: r.video_time,
    createdAt: r.created_at,
  };
}

export function listPhrases(userId: number, q?: string) {
  const where = ['user_id = ?'];
  const params: (string | number)[] = [userId];
  if (q) {
    where.push('(phrase LIKE ? OR meaning_vi LIKE ? OR note LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = all<PhraseRow>(
    `SELECT * FROM phrases WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT 500`,
    ...params,
  );
  return { items: rows.map(toPhrase), total: rows.length };
}

export async function addPhrase(
  userId: number,
  input: { phrase: string; meaningVi?: string; note?: string; sentence?: string; videoId?: string; videoTime?: number },
) {
  const phrase = input.phrase.trim();
  if (!phrase) throw new HttpError(400, 'Thiếu mẫu câu');
  const meaningVi = input.meaningVi?.trim() || (await translate(phrase));

  const r = run(
    `INSERT INTO phrases (user_id, phrase, meaning_vi, note, sentence, video_id, video_time)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    userId,
    phrase,
    meaningVi,
    input.note?.trim() ?? '',
    input.sentence?.trim() ?? '',
    input.videoId ?? null,
    input.videoTime ?? null,
  );
  return toPhrase(get<PhraseRow>('SELECT * FROM phrases WHERE id = ?', Number(r.lastInsertRowid))!);
}

export function deletePhrase(userId: number, id: number) {
  const r = run('DELETE FROM phrases WHERE id = ? AND user_id = ?', id, userId);
  if (!r.changes) throw new HttpError(404, 'Không tìm thấy mẫu câu');
}
