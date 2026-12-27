import { z } from 'zod';
import { get, run } from '../db/index.ts';

const GOAL = 'Mục tiêu từ 10 đến 500 XP';
const NEW = 'Số thẻ mới từ 1 đến 100';
const RATE = 'Tốc độ đọc từ 0.5 đến 1.5';

export const settingsSchema = z.object({
  dailyGoal: z.number().int().min(10, GOAL).max(500, GOAL),
  newPerDay: z.number().int().min(1, NEW).max(100, NEW),
  ttsRate: z.number().min(0.5, RATE).max(1.5, RATE),
  autoPause: z.boolean(),
}).partial();

export interface UserSettings {
  dailyGoal: number;
  newPerDay: number;
  ttsRate: number;
  autoPause: boolean;
}

const DEFAULTS: UserSettings = { dailyGoal: 50, newPerDay: 10, ttsRate: 1, autoPause: false };

export async function getUserSettings(userId: number): Promise<UserSettings> {
  const row = await get<Omit<UserSettings, 'autoPause'> & { autoPause: number }>(
    `SELECT daily_goal AS "dailyGoal", new_per_day AS "newPerDay", tts_rate AS "ttsRate", auto_pause AS "autoPause"
     FROM user_settings WHERE user_id = ?`,
    userId,
  );
  return row ? { ...row, autoPause: row.autoPause === 1 } : { ...DEFAULTS };
}

export async function updateUserSettings(userId: number, patch: z.infer<typeof settingsSchema>): Promise<UserSettings> {
  const parsed = settingsSchema.parse(patch);
  const next = { ...(await getUserSettings(userId)), ...parsed };
  await run(
    `INSERT INTO user_settings (user_id, daily_goal, new_per_day, tts_rate, auto_pause) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET daily_goal = EXCLUDED.daily_goal, new_per_day = EXCLUDED.new_per_day,
       tts_rate = EXCLUDED.tts_rate, auto_pause = EXCLUDED.auto_pause`,
    userId, next.dailyGoal, next.newPerDay, next.ttsRate, next.autoPause ? 1 : 0,
  );
  return next;
}
