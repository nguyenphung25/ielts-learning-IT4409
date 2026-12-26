import type { Topic, TopicWord } from '../types/topics.ts';
import { api } from '../lib/api.ts';
import { request } from './request.ts';

export function listTopics() {
  return request<Topic[]>('/topics');
}

export function getTopic(slug: string) {
  return request<{ topic: Topic; words: TopicWord[] }>(`/topics/${encodeURIComponent(slug)}`);
}

export function addTopicWords(slug: string, wordIds?: number[]) {
  return request<{ added: number }>(`/topics/${encodeURIComponent(slug)}/add`, { wordIds });
}

export function markSeen(slug: string, topicWordId: number, known: boolean) {
  return request<{ ok: true }>(`/topics/${encodeURIComponent(slug)}/seen`, { topicWordId, known });
}

export const createTopic = (input: { name: string; description?: string }) => api.post<Topic>('/topics', input);

export const deleteTopic = (slug: string) => api.del<{ ok: true }>(`/topics/${encodeURIComponent(slug)}`);

export const addCustomWord = (slug: string, input: { word: string; meaningVi: string; ipa?: string; example?: string }) =>
  api.post<{ id: number }>(`/topics/${encodeURIComponent(slug)}/words`, input);

export const removeCustomWord = (slug: string, wordId: number) =>
  api.del<{ ok: true }>(`/topics/${encodeURIComponent(slug)}/words/${wordId}`);
