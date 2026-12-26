import { api } from '../lib/api.ts';
import type { DueResponse, GradeResponse, ReviewCard } from '../types/review.ts';

export const getDue = () => api.get<DueResponse>('/review/due');

export const rate = (wordId: number, rating: 1 | 2 | 3 | 4) =>
  api.post<GradeResponse>(`/review/${wordId}`, { rating });

export const undoReview = () => api.post<{ card: ReviewCard }>('/review/undo', {});

export const getHardWords = () => api.get<{ cards: ReviewCard[] }>('/review/hard');
