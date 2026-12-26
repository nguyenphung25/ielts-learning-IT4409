import { api, qs } from '../lib/api.ts';

export type SpeakingSource = 'words' | 'phrases' | 'topic';
export type TargetType = 'word' | 'phrase' | 'topic';

export interface SpeakingItem {
  targetType: TargetType;
  targetText: string;
  meaningVi: string;
  ipa: string;
  audio: string;
  sentence: string;
}

export interface SpeakingSession {
  source: SpeakingSource;
  fallback: boolean;
  items: SpeakingItem[];
}

export interface AttemptResult {
  matched: boolean;
  score: number;
  xp: number;
}

export interface SpeakingStats {
  total: number;
  matched: number;
  accuracy: number;
  recent: Array<{
    id: number;
    targetType: TargetType;
    targetText: string;
    spoken: string;
    matched: boolean;
    score: number;
    createdAt: string;
  }>;
}

export const getSpeakingSession = (source: SpeakingSource) =>
  api.get<SpeakingSession>(`/speaking/session${qs({ source })}`);

export const getSpeakingStats = () => api.get<SpeakingStats>('/speaking/stats');

export const sendAttempt = (input: { targetType: TargetType; targetText: string; spoken: string }) =>
  api.post<AttemptResult>('/speaking/attempts', input);
