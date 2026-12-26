import { api } from '../lib/api.ts';
import type { Word } from '../types/words.ts';

export interface Upgrade {
  word: string;
  vi: string;
  note: string;
  inNotebook: boolean;
}

export interface UpgradeEntry {
  basic: string;
  pos: string;
  upgrades: Upgrade[];
}

export interface WordProfile {
  term: string;
  lemma: string;
  rank: number | null;
  band: string;
  cefr: string;
  family: { word: string; pos: string }[];
  senses: { pos: string; gloss: string; examples: string[]; synonyms: string[] }[];
  collocations: { phrase: string; vi: string; example: string }[];
  upgrades: Upgrade[];
  replaces: string[];
  notebook: Word | null;
  occurrences: { videoId: string; title: string; time: number; text: string }[];
}

export const getWordProfile = (term: string) =>
  api.get<{ profile: WordProfile }>(`/profile/${encodeURIComponent(term)}`);

export const getUpgrades = () => api.get<{ items: UpgradeEntry[] }>('/practice/upgrades');
