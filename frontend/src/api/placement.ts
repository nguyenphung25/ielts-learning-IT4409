import { api } from '../lib/api.ts';

export interface PlacementBand {
  key: string;
  label: string;
  size: number;
  known: number;
  total: number;
  corrected: number;
}

export interface PlacementResult {
  estVocab: number;
  cefr: string;
  band: string;
  falseAlarm: number;
  bands: PlacementBand[];
  warning: string | null;
  createdAt: string;
}

export interface PlacementAnswer {
  word: string;
  known: boolean;
}

export const getPlacementTest = () => api.get<{ items: string[] }>('/placement/test');

export const getLastPlacement = () => api.get<{ result: PlacementResult | null }>('/placement/last');

export const submitPlacement = (answers: PlacementAnswer[]) =>
  api.post<{ result: PlacementResult }>('/placement/result', { answers });
