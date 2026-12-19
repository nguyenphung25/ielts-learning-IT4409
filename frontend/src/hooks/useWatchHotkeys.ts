import { useEffect, useRef } from 'react';

interface Actions {
  togglePlay: () => void;
  prev: () => void;
  next: () => void;
  replay: () => void;
}

/** Phím tắt trang xem: Space phát/dừng, ← → câu trước/sau, R lặp câu */
export function useWatchHotkeys(actions: Actions) {
  // Giữ hàm mới nhất trong ref để không phải gắn lại listener mỗi lần render
  const ref = useRef(actions);
  useEffect(() => {
    ref.current = actions;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      // Đang gõ chữ (ô chép chính tả, ô tìm kiếm…) → để phím cho ô nhập
      if (el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const a = ref.current;
      switch (e.key) {
        case ' ':
          // Space trên nút/link là bấm nút đó, không phát/dừng thêm
          if (el?.closest('button, a, [role="tab"]')) return;
          a.togglePlay();
          break;
        case 'ArrowLeft':
          a.prev();
          break;
        case 'ArrowRight':
          a.next();
          break;
        case 'r':
        case 'R':
          a.replay();
          break;
        default:
          return;
      }
      e.preventDefault(); // không cuộn trang khi bấm Space / mũi tên
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
