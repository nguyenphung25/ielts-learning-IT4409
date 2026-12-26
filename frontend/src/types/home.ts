export interface HomeSummary {
  xpToday: number;
  xpTotal: number;
  level: number;
  current: number;
  needed: number;
  streak: number;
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
}
