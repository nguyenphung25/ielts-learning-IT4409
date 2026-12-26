import { api } from '../lib/api.ts';
import type { FluencySession, FluencyTopic, RoundInput, RoundResult, SessionInput } from '../types/fluency.ts';

export const getTopics = () => api.get<{ topics: FluencyTopic[] }>('/fluency/topics');

export const getSessions = () => api.get<{ sessions: FluencySession[] }>('/fluency/sessions');

export const createSession = (input: SessionInput) =>
  api.post<{ session: FluencySession }>('/fluency/sessions', input);

export const saveRound = (sessionId: number, input: RoundInput) =>
  api.post<RoundResult>(`/fluency/sessions/${sessionId}/rounds`, input);

export const deleteSession = (sessionId: number) => api.del<null>(`/fluency/sessions/${sessionId}`);
