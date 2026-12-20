export interface HomeSummary {
  xpToday: number;
  xpTotal: number;
  level: number;
  current: number;
  needed: number;
  streak: number;
  dueCount: number;
  last7: { day: string; xp: number }[];
}
