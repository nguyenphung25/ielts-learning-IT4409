import { api } from '../lib/api.ts';
import type { PracticeMode, Question, SessionInput, TopicSummary } from '../types/practice.ts';

export const startSession = (body: SessionInput) =>
  api.post<{ questions: Question[] }>('/practice/session', body);

export const sendResult = (body: {
  mode: PracticeMode;
  total: number;
  correct: number;
  wrongWordIds: number[];
}) => api.post<{ xp: number }>('/practice/result', body);

export const getTopics = () => api.get<{ topics: TopicSummary[] }>('/topics');
