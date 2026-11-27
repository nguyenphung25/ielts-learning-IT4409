import { get } from '../db/index.ts';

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
