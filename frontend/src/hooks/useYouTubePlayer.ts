import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerControls } from '../types/videos.ts';

// Kiểu tối thiểu của YouTube IFrame Player API
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: object) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
/** Nạp script iframe_api đúng một lần cho cả app */
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  apiPromise ??= new Promise<void>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      apiPromise = null; // lần sau thử nạp lại
      s.remove();
      reject(new Error('Không tải được trình phát YouTube, kiểm tra kết nối mạng'));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

/** Mã lỗi của trình phát → câu báo tiếng Việt */
function playerError(code: number) {
  if (code === 101 || code === 150) return 'Video này không cho phép phát trên trang khác';
  if (code === 100) return 'Video không tồn tại hoặc đã bị xoá';
  return 'Trình phát YouTube gặp lỗi, thử tải lại trang';
}

export function useYouTubePlayer(videoId: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const segmentEnd = useRef<number | null>(null);
  // Khi bấm tua trước lúc video kịp phát (YouTube đang buffering trả getCurrentTime() = 0), giữ mốc vừa tua để UI không bị giật về câu đầu
  const pendingSeek = useRef<{ to: number; until: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rate, setRateState] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const box = containerRef.current!;
    // YouTube thay thế phần tử bằng iframe → tạo div con riêng để React không bị lệch DOM
    const host = document.createElement('div');
    box.appendChild(host);
    setError(null);
    setTime(0);
    setRateState(1);

    loadApi().then(
      () => {
        if (cancelled) return;
        playerRef.current = new window.YT!.Player(host, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0 },
          events: {
            onReady: () => !cancelled && setReady(true),
            // 1 = đang phát, 3 = đang tải (vẫn coi là phát), 2 = tạm dừng, 0 = hết
            onStateChange: (e: { data: number }) => !cancelled && setPlaying(e.data === 1 || e.data === 3),
            onError: (e: { data: number }) => !cancelled && setError(playerError(e.data)),
          },
        });
      },
      (e: Error) => !cancelled && setError(e.message),
    );

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      segmentEnd.current = null;
      box.innerHTML = '';
      setReady(false);
      setPlaying(false);
    };
  }, [videoId]);

  // Đọc thời gian 5 lần/giây khi đang phát; tự dừng khi phát hết đoạn
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      const now = p.getCurrentTime();
      const pending = pendingSeek.current;
      if (pending) {
        if (Math.abs(now - pending.to) <= 1.5 || Date.now() >= pending.until) {
          pendingSeek.current = null;
        } else {
          return;
        }
      }
      setTime(now);
      if (segmentEnd.current !== null && now >= segmentEnd.current) {
        segmentEnd.current = null;
        p.pauseVideo();
      }
    }, 200);
    return () => clearInterval(t);
  }, [playing]);

  const seekTo = useCallback((s: number) => {
    pendingSeek.current = { to: s, until: Date.now() + 2500 };
    playerRef.current?.seekTo(s, true);
    setTime(s);
  }, []);

  const controls: PlayerControls = useMemo(() => ({
    play: () => playerRef.current?.playVideo(),
    pause: () => playerRef.current?.pauseVideo(),
    // Tua tay thì huỷ việc tự dừng của đoạn đang lặp
    seek: (s) => {
      segmentEnd.current = null;
      seekTo(s);
    },
    playSegment: (start, end) => {
      seekTo(start);
      segmentEnd.current = end;
      playerRef.current?.playVideo();
    },
    setRate: (r) => {
      playerRef.current?.setPlaybackRate(r);
      setRateState(r);
    },
    getTime: () => playerRef.current?.getCurrentTime() ?? 0,
  }), [seekTo]);

  return { containerRef, ready, playing, time, rate, error, controls };
}
