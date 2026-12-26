import { api } from '../lib/api.ts';
import type { User } from '../types/auth.ts';
import type { VideoCard } from '../types/videos.ts';

export interface UserSettings {
  dailyGoal: number;
  newPerDay: number;
  ttsRate: number;
  autoPause: boolean;
}

export interface Progress {
  dailyGoal: number;
  level: number;
  current: number;
  needed: number;
  xpTotal: number;
  streak: number;
  bestStreak: number;
  last30: {
    day: string; xp: number; reviews: number; newWords: number; practice: number;
    watchSeconds: number; shadow: number; dictation: number;
  }[];
  heatmap: { day: string; xp: number }[];
  totals: { reviews: number; newWords: number; practice: number; watchMinutes: number; shadow: number; dictation: number };
  vocab: { total: number; fresh: number; learning: number; reviewing: number; known: number };
  milestones: {
    id: string; emoji: string; title: string; desc: string; unlocked: boolean; progress: number; target: number;
  }[];
}

export interface Channel {
  id: string;
  name: string;
  handle: string;
  emoji: string;
  description: string;
}

export const getSettings = () => api.get<UserSettings>('/settings');
export const saveSettings = (patch: Partial<UserSettings>) => api.put<UserSettings>('/settings', patch);
export const updateProfile = (name: string) => api.patch<{ user: User }>('/auth/profile', { name });
export const changePassword = (currentPassword: string, newPassword: string) =>
  api.post<{ ok: true }>('/auth/password', { currentPassword, newPassword });
export const getProgress = () => api.get<Progress>('/progress');
export const getChannels = () => api.get<{ items: Channel[] }>('/videos/channels');
export const getChannel = (id: string) =>
  api.get<{ channel: Channel & { avatar: string }; items: VideoCard[] }>(`/videos/channels/${encodeURIComponent(id)}`);
