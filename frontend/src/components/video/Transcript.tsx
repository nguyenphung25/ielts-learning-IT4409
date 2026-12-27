import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Play, Search } from 'lucide-react';
import type { Sentence } from '../../types/videos.ts';
import { fmtTime } from './timing.ts';
import { cn } from '../../lib/cn.ts';
import { cleanSelection, cleanWord } from './SentenceBar.tsx';

export default function Transcript({ sentences, current, statuses, onPick, onWord }: {
  sentences: Sentence[];
  current: number;
  statuses?: ReadonlyMap<string, string>;
  onPick: (s: Sentence) => void;
  onWord?: (word: string, rect: DOMRect, sentence: Sentence) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const userScrollAt = useRef(0);
  const [query, setQuery] = useState('');
  const [follow, setFollow] = useState(true);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? sentences.filter((s) => s.text.toLowerCase().includes(q)) : sentences;
  }, [sentences, query]);

  useEffect(() => {
    const list = listRef.current;
    if (!follow || !list || query.trim()) return;
    // Người dùng vừa tự cuộn để đọc → để yên 4 giây
    if (Date.now() - userScrollAt.current < 4000) return;
    const el = list.querySelector<HTMLElement>(`[data-index="${current}"]`);
    if (!el) return;
    // Chỉ cuộn trong khung transcript, không kéo cả trang như scrollIntoView
    list.scrollTo({ top: el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  }, [current, follow, query]);

  const markUserScroll = () => { userScrollAt.current = Date.now(); };

  function handleMouseUp() {
    if (!onWord) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const text = cleanSelection(sel.toString());
    if (!text.includes(' ') || text.length > 160) return;
    const range = sel.getRangeAt(0);
    const anchorEl = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
    const row = anchorEl?.closest<HTMLElement>('[data-index]');
    const idx = Number(row?.dataset.index);
    const s = sentences[idx];
    if (s) onWord(text, range.getBoundingClientRect(), s);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-2.5 py-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong phụ đề…"
            aria-label="Tìm trong phụ đề"
            className="h-8 w-full rounded-lg bg-surface-2 pl-8 pr-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          />
        </div>
        <button
          type="button"
          onClick={() => { setFollow((v) => !v); userScrollAt.current = 0; }}
          aria-pressed={follow}
          title="Tự cuộn theo video"
          className={cn(
            'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-bold transition-colors',
            follow ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300' : 'bg-surface-2 text-muted',
          )}
        >
          <Crosshair size={14} /> Theo dõi
        </button>
      </div>
      <ol
        ref={listRef}
        onWheel={markUserScroll}
        onTouchMove={markUserScroll}
        onMouseUp={handleMouseUp}
        className="relative min-h-0 flex-1 space-y-1 overflow-y-auto p-2"
        aria-label="Phụ đề"
      >
        {visible.map((s) => {
          const active = s.i === current;
          return (
            <li
              key={s.i}
              data-index={s.i}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'group relative flex items-start gap-2 rounded-xl px-2 py-1.5 text-left transition-colors',
                active ? 'bg-brand-100 font-semibold dark:bg-brand-900/50' : 'hover:bg-surface-2',
              )}
            >
              <button
                type="button"
                onClick={() => onPick(s)}
                title={`Phát từ ${fmtTime(s.start)}`}
                aria-label={`Phát từ ${fmtTime(s.start)}`}
                className={cn(
                  'mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums transition-colors',
                  active
                    ? 'bg-brand-600 text-white'
                    : 'bg-surface-2 text-muted hover:bg-brand-100 hover:text-brand-700 dark:hover:bg-brand-900/60 dark:hover:text-brand-300',
                )}
              >
                {fmtTime(s.start)}
              </button>
              <p className="min-w-0 flex-1 select-text text-sm leading-relaxed">
                {s.text.split(' ').map((tok, k) => {
                  const w = cleanWord(tok);
                  const status = w ? statuses?.get(w.toLowerCase()) : undefined;
                  if (!w || !onWord) {
                    return (
                      <Fragment key={k}>
                        {k > 0 && ' '}
                        {status ? <span className="word-token" data-status={status}>{tok}</span> : tok}
                      </Fragment>
                    );
                  }
                  return (
                    <Fragment key={k}>
                      {k > 0 && ' '}
                      <span
                        role="button"
                        tabIndex={0}
                        title={`Bấm để dịch “${w}”`}
                        className="word-token"
                        data-status={status}
                        onClick={(e) => {
                          if (cleanSelection(window.getSelection()?.toString() ?? '').includes(' ')) return;
                          onWord(w, e.currentTarget.getBoundingClientRect(), s);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onWord(w, e.currentTarget.getBoundingClientRect(), s);
                          }
                        }}
                      >
                        {tok}
                      </span>
                    </Fragment>
                  );
                })}
              </p>
              <button
                type="button"
                onClick={() => onPick(s)}
                title="Phát câu này"
                aria-label="Phát câu này"
                className="mt-0.5 shrink-0 rounded-md p-1 text-muted opacity-0 transition-opacity hover:bg-surface hover:text-brand-600 group-hover:opacity-100 focus:opacity-100"
              >
                <Play size={13} />
              </button>
            </li>
          );
        })}
        {visible.length === 0 && (
          <li className="muted py-8 text-center text-sm">Không tìm thấy câu nào khớp “{query}”.</li>
        )}
      </ol>
    </div>
  );
}
