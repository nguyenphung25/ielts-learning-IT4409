import { useEffect, useRef } from 'react';
import type { Sentence } from '../../types/videos.ts';
import { fmtTime } from './timing.ts';

export default function Transcript({ sentences, current, onPick, hidden }: {
  sentences: Sentence[];
  current: number;
  onPick: (s: Sentence) => void;
  /** Làm mờ chữ (tab Chính tả) để không lộ đáp án */
  hidden?: boolean;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const userScrollAt = useRef(0);

  useEffect(() => {
    const list = listRef.current;
    const el = list?.children[current] as HTMLElement | undefined;
    if (!list || !el) return;
    // Người dùng vừa tự cuộn để đọc → để yên 4 giây
    if (Date.now() - userScrollAt.current < 4000) return;
    // Chỉ cuộn trong khung transcript, không kéo cả trang như scrollIntoView
    list.scrollTo({ top: el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  }, [current]);

  const markUserScroll = () => { userScrollAt.current = Date.now(); };

  return (
    <ol
      ref={listRef}
      onWheel={markUserScroll}
      onTouchMove={markUserScroll}
      className="card relative max-h-[60vh] space-y-1 overflow-y-auto p-2 lg:max-h-[calc(100dvh-8rem)]"
      aria-label="Phụ đề"
    >
      {sentences.map((s) => (
        <li key={s.i}>
          <button
            type="button"
            onClick={() => onPick(s)}
            aria-current={s.i === current ? 'true' : undefined}
            className={`flex w-full gap-2 rounded-lg px-2 py-1.5 text-left ${
              s.i === current
                ? 'bg-indigo-100 font-semibold dark:bg-indigo-900/50'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="muted shrink-0 pt-0.5 text-xs tabular-nums">{fmtTime(s.start)}</span>
            <span className={hidden ? 'blur-sm select-none' : undefined}>{s.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
