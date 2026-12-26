export type FluencyMode = 'standard' | 'quick';
export type RoundNo = 1 | 2 | 3;

export interface FluencyTopic {
  id: string;
  title: string;
  titleVi: string;
  category: 'people' | 'places' | 'objects' | 'events' | 'experiences';
  prompt: string;
  bullets: string[];
  usefulPhrases: string[];
}

export interface FluencyRound {
  id: number;
  hasAudio: boolean;
  roundNo: RoundNo;
  targetSec: number;
  durationSec: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  transcript: string;
}

export interface FluencySession {
  id: number;
  topicId: string;
  topicTitle: string;
  mode: FluencyMode;
  createdAt: string;
  targets: [number, number, number];
  rounds: FluencyRound[];
  wpmDelta: number | null;
}

export interface SessionInput {
  topicId?: string;
  customTitle?: string;
  mode: FluencyMode;
}

export interface RoundInput {
  roundNo: RoundNo;
  targetSec: number;
  durationSec: number;
  transcript: string;
}

export interface RoundResult {
  round: FluencyRound;
  analysis: { wordCount: number; wpm: number; fillerCount: number; fillers: Record<string, number> };
  xp: number;
}
