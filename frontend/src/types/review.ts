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
