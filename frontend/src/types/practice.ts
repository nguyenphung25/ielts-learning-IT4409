export type PracticeMode = 'choice' | 'cloze' | 'listen';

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

export interface TopicSummary {
  slug: string;
  title: string;
}

export interface SessionInput {
  source: 'notebook' | 'topic';
  topicSlug?: string;
  mode: PracticeMode;
  count: number;
}
