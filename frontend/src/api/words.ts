import { api, qs } from '../lib/api.ts';
import type { LookupResult, SaveWordInput, Word, WordStatus } from '../types/words.ts';

export const lookup = (word: string, sentence?: string) =>
  api.get<LookupResult>(`/lookup${qs({ word, sentence })}`);

export const saveWord = (input: SaveWordInput) =>
  api.post<{ word: Word; created: boolean }>('/words', input);

export const listWords = (p: { q?: string; status?: WordStatus | ''; sort?: string }) =>
  api.get<{ items: Word[]; total: number }>(`/words${qs(p)}`);

export const updateWord = (
  id: number,
  body: Partial<Pick<Word, 'meaningVi' | 'note'>> & { known?: boolean },
) => api.patch<{ word: Word }>(`/words/${id}`, body);

export const deleteWord = (id: number) => api.del<{ ok: true }>(`/words/${id}`);
