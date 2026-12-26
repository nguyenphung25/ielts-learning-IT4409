import { api, qs } from '../lib/api.ts';
import type { VideoCard, VideoDetail, VideoInfo, VideoNote, WatchedVideo } from '../types/videos.ts';

export const getFeedChips = () => api.get<{ items: { key: string; label: string }[] }>('/videos/chips');
export const getVideoFeed = (chip = 'all', cursor?: string) =>
  api.get<{ items: VideoCard[]; cursor: string | null }>(`/videos/feed${qs({ chip, cursor })}`);
export const searchVideos = (q: string, cursor?: string) =>
  api.get<{ items: VideoCard[]; cursor: string | null }>(`/videos/search${qs({ q, cursor })}`);
export const getVideo = (id: string) => api.get<VideoDetail>(`/videos/${id}`);
export const getHistory = () => api.get<{ items: WatchedVideo[] }>('/videos/history');
export const getSaved = () => api.get<{ items: WatchedVideo[] }>('/videos/history?saved=1');
export const setSaved = (v: Omit<VideoInfo, 'thumbnail'>, saved: boolean) =>
  api.put<{ saved: boolean }>(`/videos/${v.id}/saved`, {
    saved, title: v.title, channel: v.channel, durationSec: v.durationSec,
  });
export const deleteHistory = (id: string) => api.del<null>(`/videos/${id}/history`);
export const getNotes = (id: string) => api.get<{ items: VideoNote[] }>(`/videos/${id}/notes`);
export const addNote = (id: string, timeSec: number, content: string) =>
  api.post<VideoNote>(`/videos/${id}/notes`, { timeSec, content });
export const deleteNote = (id: string, noteId: number) => api.del<null>(`/videos/${id}/notes/${noteId}`);
export const uploadTranscript = (id: string, content: string) =>
  api.post<VideoDetail>(`/videos/${id}/transcript`, { content });
export const translateSentence = (text: string) => api.post<{ text: string }>('/translate', { text });
export const sendProgress = (id: string, position: number, seconds: number) =>
  api.post<{ xp: number }>(`/videos/${id}/progress`, { position, seconds });

/** Lấy id từ link YouTube (watch?v=, youtu.be/, shorts/, embed/, live/) hoặc chính id */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  // Chuỗi 11 ký tự trơn chỉ là id khi có số, -, _ hoặc chữ hoa ở giữa — tránh nhầm từ khoá như "programming"
  if (/^[\w-]{11}$/.test(s) && /[\d_-]|.[A-Z]/.test(s)) return s;
  const m = s.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/);
  return m ? m[1] : null;
}
