import { api } from '../lib/api.ts';
import type { DueResponse, GradeResponse } from '../types/review.ts';

export const getDue = () => api.get<DueResponse>('/review/due');
export const rate = (wordId: number, rating: 1 | 2 | 3 | 4) =>
  api.post<GradeResponse>(`/review/${wordId}`, { rating });
export const markKnown = (wordId: number) =>
  api.post<{ success: boolean }>(`/review/${wordId}/known`);
export const getHardWords = () =>
  api.get<{ cards: DueResponse['cards'] }>('/review/hard');
