export type WordStatus = 'new' | 'learning' | 'known';

export interface Word {
  id: number;
  word: string;
  meaningVi: string;
  ipa: string;
  audio: string;
  pos: string;
  definition: string;
  sentence: string;
  sentenceVi: string;
  videoId: string | null;
  videoTime: number | null;
  source: 'video' | 'manual' | 'topic';
  note: string;
  status: WordStatus;
  due: string;
  createdAt: string;
}
