import type { Topic, TopicWord } from '../types/topics.ts';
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
