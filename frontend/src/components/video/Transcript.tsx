import { Fragment, useEffect, useRef } from 'react';
import type { Sentence } from '../../types/videos.ts';
import { fmtTime } from './timing.ts';
import { cn } from '../../lib/cn.ts';
import { cleanWord } from './SentenceBar.tsx';

export default function Transcript({ sentences, current, statuses, onPick }: {
  sentences: Sentence[];
  current: number;
  statuses?: ReadonlyMap<string, string>;
  onPick: (s: Sentence) => void;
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
      className="relative min-h-0 flex-1 space-y-1 overflow-y-auto p-2"
      aria-label="Phụ đề"
    >
      {sentences.map((s) => (
        <li key={s.i}>
          <button
            type="button"
            onClick={() => onPick(s)}
            aria-current={s.i === current ? 'true' : undefined}
            className={cn('flex w-full gap-2 rounded-xl px-2 py-1.5 text-left transition-colors',
              s.i === current ? 'bg-brand-100 font-semibold dark:bg-brand-900/50' : 'hover:bg-surface-2')}
          >
            <span className="muted shrink-0 pt-0.5 text-xs tabular-nums">{fmtTime(s.start)}</span>
            <span>
              {s.text.split(' ').map((tok, k) => {
                const status = statuses?.get(cleanWord(tok).toLowerCase());
                return (
                  <Fragment key={k}>
                    {k > 0 && ' '}
                    {status ? <span className="word-token" data-status={status}>{tok}</span> : tok}
                  </Fragment>
                );
              })}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
