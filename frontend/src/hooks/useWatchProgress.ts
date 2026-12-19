import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { sendProgress } from '../api/videos.ts';
import type { PlayerControls } from '../types/videos.ts';

/**
 * Đếm thời gian video thực sự phát và gửi lên server: mỗi 30 giây,
 * khi tạm dừng và khi rời trang. Server cộng 1 XP cho mỗi phút xem.
 */
export function useWatchProgress(videoId: string, playing: boolean, time: number, controls: PlayerControls) {
  const qc = useQueryClient();
  const acc = useRef(0); // số giây đã phát nhưng chưa gửi
  const since = useRef<number | null>(null); // mốc bắt đầu phát gần nhất
  // Vị trí gần nhất: khi rời trang trình phát bị huỷ trước, getTime() lúc đó trả 0
  const lastTime = useRef(time);
  useEffect(() => {
    if (time > 0) lastTime.current = time;
  }, [time]);

  useEffect(() => {
    const collect = () => {
      if (since.current !== null) {
        acc.current += (Date.now() - since.current) / 1000;
        since.current = Date.now();
      }
    };
    const flush = () => {
      collect();
      const seconds = Math.min(60, Math.floor(acc.current));
      if (seconds < 1) return;
      acc.current -= seconds;
      sendProgress(videoId, controls.getTime() || lastTime.current, seconds)
        .then((r) => {
          qc.invalidateQueries({ queryKey: ['videos', 'history'] });
          if (r.xp) qc.invalidateQueries({ queryKey: ['home'] });
        })
        .catch(() => {}); // mất một lần gửi không ảnh hưởng việc xem
    };

    if (!playing) return;
    since.current = Date.now();
    const t = setInterval(flush, 30_000);
    return () => {
      clearInterval(t);
      flush(); // tạm dừng, đổi video hoặc rời trang → gửi nốt phần còn lại
      since.current = null;
    };
  }, [playing, videoId, controls, qc]);
}
