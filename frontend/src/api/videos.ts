import { api, qs } from '../lib/api.ts';
import type { VideoCard, VideoDetail, WatchedVideo } from '../types/videos.ts';

export const searchVideos = (q: string) => api.get<{ items: VideoCard[] }>(`/videos/search${qs({ q })}`);
export const getVideo = (id: string) => api.get<VideoDetail>(`/videos/${id}`);
export const getHistory = () => api.get<{ items: WatchedVideo[] }>('/videos/history');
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
