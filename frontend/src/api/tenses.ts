import { api, qs } from '../lib/api.ts';
import type {
  CheckResult, LessonDetail, LessonId, ProduceMode, SessionItem, SessionMode, TenseAnalysis, TensePrompt,
  TenseWriting, TensesOverview, VideoTenses, WritingResult,
} from '../types/tenses.ts';

export const getTenses = () => api.get<TensesOverview>('/tenses');
export const getLesson = (id: string) => api.get<LessonDetail>(`/tenses/lessons/${encodeURIComponent(id)}`);
export const getSession = (p: { mode: SessionMode; lesson?: LessonId; count: number; speak: '0' | '1' }) =>
  api.get<{ items: SessionItem[] }>(`/tenses/session${qs(p)}`);
export const recognize = (body: { itemId: string; ok: boolean; answer?: string }) => api.post<{ xp: number }>('/tenses/recognize', body);
export const checkAnswer = (body: { itemId: string; answer: string; mode: ProduceMode; attempt: number }) =>
  api.post<CheckResult>('/tenses/check', body);
export const analyze = (text: string) => api.post<TenseAnalysis>('/tenses/analyze', { text });
export const getPrompts = () => api.get<{ prompts: TensePrompt[] }>('/tenses/prompts');
export const getWritings = () => api.get<{ writings: TenseWriting[] }>('/tenses/writings');
export const submitWriting = (body: { promptId: string; text: string }) => api.post<WritingResult>('/tenses/writings', body);
export const reportItem = (body: { itemId: string; note: string }) => api.post<{ ok: true }>('/tenses/reports', body);
export const getVideoTenses = (videoId: string) => api.get<VideoTenses>(`/videos/${encodeURIComponent(videoId)}/tenses`);
