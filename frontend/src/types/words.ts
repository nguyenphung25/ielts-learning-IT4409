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

export interface LookupResult {
  word: string;
  ipa: string;
  ipaUk?: string;
  ipaUs?: string;
  audio: string;
  audioUk?: string;
  audioUs?: string;
  meaningVi: string;
  definitionVi?: string;
  definitions: { pos: string; definition: string; example?: string }[];
  sentenceVi: string;
  saved: Word | null;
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

export interface Phrase {
  id: number;
  phrase: string;
  meaningVi: string;
  note: string;
  sentence: string;
  videoId: string | null;
  videoTime: number | null;
  createdAt: string;
}

export interface SavePhraseInput {
  phrase: string;
  meaningVi?: string;
  note?: string;
  sentence?: string;
  videoId?: string;
  videoTime?: number;
}
