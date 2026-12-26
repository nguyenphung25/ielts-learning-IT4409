export type PracticeMode = 'choice' | 'cloze' | 'listen' | 'spelling' | 'match'
  | 'collocation' | 'wordform' | 'synonym' | 'upgrade' | 'mixed';
export type NotebookFilter = 'all' | 'learning' | 'hard' | 'new';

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
  explain?: string;
}

export interface TopicSummary {
  slug: string;
  name: string;
  nameVi: string;
  icon: string;
  wordCount: number;
  inNotebook: number;
}

export interface SessionInput {
  source: 'notebook' | 'topic';
  topicSlug?: string;
  mode: PracticeMode;
  count: number;
  filter?: NotebookFilter;
}
