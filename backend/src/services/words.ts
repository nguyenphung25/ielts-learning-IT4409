import { get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp, XP } from './activity.ts';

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
