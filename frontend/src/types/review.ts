import type { Word } from './words.ts';

export interface ReviewCard extends Word {
  state: number;
  lapses: number;
  intervals: Record<1 | 2 | 3 | 4, string>;
}

export interface DueResponse {
  cards: ReviewCard[];
  dueCount: number;
  newLeft: number;
}

export interface GradeResponse {
  card: ReviewCard;
  again: boolean;
  xp: number;
}

export interface WarmupCard {
  kind: 'word' | 'phrase';
  id: number;
  term: string;
  meaningVi: string;
  lapses: number;
  reason: 'lapse' | 'overdue' | 'new';
  overdueDays: number;
}

export interface WarmupResponse {
  cards: WarmupCard[];
  totalDue: number;
  wordsDue: number;
  phrasesDue: number;
  minutes: number;
}
