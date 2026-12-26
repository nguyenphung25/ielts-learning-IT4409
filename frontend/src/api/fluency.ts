import { api } from '../lib/api.ts';
import type { FluencySession, FluencyTopic, RoundInput, RoundResult, SessionInput } from '../types/fluency.ts';

export const getTopics = () => api.get<{ topics: FluencyTopic[] }>('/fluency/topics');

export const getSessions = () => api.get<{ sessions: FluencySession[] }>('/fluency/sessions');

export const createSession = (input: SessionInput) =>
  api.post<{ session: FluencySession }>('/fluency/sessions', input);

export const saveRound = (sessionId: number, input: RoundInput) =>
  api.post<RoundResult>(`/fluency/sessions/${sessionId}/rounds`, input);

export const roundAudioUrl = (roundId: number) => `/api/fluency/rounds/${roundId}/audio`;

export async function uploadRoundAudio(roundId: number, audio: Blob) {
  const response = await fetch(roundAudioUrl(roundId), {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': audio.type || 'audio/webm' },
    body: audio,
  });
  if (!response.ok) throw new Error('Không lưu được bản ghi âm lên máy chủ.');
}

export const deleteSession = (sessionId: number) => api.del<null>(`/fluency/sessions/${sessionId}`);
