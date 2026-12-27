export type TodayStepKey = 'review' | 'watch' | 'shadow' | 'speak' | 'fluency';

export interface TodayStep {
  key: TodayStepKey;
  title: string;
  desc: string;
  link: string;
  done: boolean;
  progress?: string;
}

export interface WordOfTheDay {
  word: string;
  ipa: string;
  pos: string;
  meaningVi: string;
  example: string;
  exampleVi: string;
}

export interface HomeSummary {
  xpToday: number;
  xpTotal: number;
  level: number;
  current: number;
  needed: number;
  streak: number;
  bestStreak: number;
  dueCount: number;
  last7: { day: string; xp: number }[];
  last14: { day: string; xp: number }[];
  todayStats: {
    reviews: number;
    newWords: number;
    practice: number;
    watchSeconds: number;
    shadow: number;
    dictation: number;
  };
  vocabStats: { total: number; known: number; learning: number; fresh: number };
  dailyGoal: number;
  plan: { id: 'review' | 'video' | 'practice'; done: boolean }[];
  todaySteps: TodayStep[];
  wordOfTheDay: WordOfTheDay | null;
  milestonesSummary: { unlocked: number; total: number };
}
