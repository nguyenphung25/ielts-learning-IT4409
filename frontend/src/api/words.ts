import { api, qs } from '../lib/api.ts';
import type { LookupResult, Phrase, SavePhraseInput, SaveWordInput, Word, WordStatus } from '../types/words.ts';

export const lookup = (word: string, sentence?: string) =>
  api.get<LookupResult>(`/lookup${qs({ word, sentence })}`);

export const saveWord = (input: SaveWordInput) =>
  api.post<{ word: Word; created: boolean }>('/words', input);

export const listWords = (p: { q?: string; status?: WordStatus | ''; sort?: string; source?: Word['source'] | '' }) =>
  api.get<{ items: Word[]; total: number }>(`/words${qs(p)}`);

export const updateWord = (
  id: number,
  body: Partial<Pick<Word, 'meaningVi' | 'note'>> & { known?: boolean },
) => api.patch<{ word: Word }>(`/words/${id}`, body);

export const deleteWord = (id: number) => api.del<{ ok: true }>(`/words/${id}`);

export const listPhrases = (q?: string) => api.get<{ items: Phrase[]; total: number }>(`/phrases${qs({ q })}`);

export const savePhrase = (input: SavePhraseInput) => api.post<{ phrase: Phrase }>('/phrases', input);

export const deletePhrase = (id: number) => api.del<{ ok: true }>(`/phrases/${id}`);
