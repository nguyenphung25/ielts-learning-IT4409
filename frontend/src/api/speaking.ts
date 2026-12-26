import { request } from './request.ts';

interface SpeakingResult {
  videoId: string;
  sentenceIndex: number;
  score: number;
}

export function sendShadowing(result: SpeakingResult) {
  return request<{ xp: number }>('/shadowing/result', result);
}

export function sendDictation(result: SpeakingResult) {
  return request<{ xp: number }>('/dictation/result', result);
}
