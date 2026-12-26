import { api } from '../lib/api.ts';
import type { DueResponse, GradeResponse, ReviewCard, WarmupResponse } from '../types/review.ts';

export const getDue = () => api.get<DueResponse>('/review/due');

export const rate = (wordId: number, rating: 1 | 2 | 3 | 4) =>
  api.post<GradeResponse>(`/review/${wordId}`, { rating });

export const undoReview = () => api.post<{ card: ReviewCard }>('/review/undo', {});

export const getHardWords = () => api.get<{ cards: ReviewCard[] }>('/review/hard');

export const getDuePhrases = () => api.get<DueResponse>('/review/phrases/due');

export const ratePhrase = (phraseId: number, rating: 1 | 2 | 3 | 4) =>
  api.post<GradeResponse>(`/review/phrases/${phraseId}`, { rating });

export const getWarmup = () => api.get<WarmupResponse>('/review/warmup');
