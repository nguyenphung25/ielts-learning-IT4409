import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { addTopicWords, markSeen } from '../../api/topics.ts';
import type { TopicWord } from '../../types/topics.ts';
import { Emoji3D } from '../ui/Emoji3D.tsx';
import { canPronounce, pronounce } from './pronounce.ts';
import { refreshTopic } from './refresh-topic.ts';

export default function SwipeDeck({ slug, words }: { slug: string; words: TopicWord[] }) {
  const client = useQueryClient();
  const [deck] = useState(() => words.filter((word) => !word.inNotebook && word.seen === null));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const word = deck[index];

  const answer = useCallback(async (known: boolean) => {
    if (!word || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      // Lưu vào sổ trước để thẻ chưa biết có thể thử lại nếu yêu cầu thất bại.
      if (!known) await addTopicWords(slug, [word.id]);
      await markSeen(slug, word.id, known);
      setIndex((current) => current + 1);
      setFlipped(false);
      await refreshTopic(client, slug);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa lưu được kết quả. Hãy thử lại.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }, [client, slug, word]);

  useEffect(() => {
    if (!word) return;

    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.repeat) return;
      const element = event.target;
      if (element instanceof HTMLElement && (element.isContentEditable || element.closest('input, textarea, select, [role="textbox"]'))) return;

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        void answer(event.key === 'ArrowRight');
      } else if (event.key === ' ' && !(element instanceof HTMLElement && element.closest('button, a'))) {
        event.preventDefault();
        setFlipped((value) => !value);
      }
    }

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [answer, word]);

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (busy || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('[data-no-drag]')) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x;
    if (Math.abs(x) <= Math.max(8, Math.abs(event.clientY - start.y))) return;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
    setDragX(Math.max(-100, Math.min(100, x)));
  }

  function cancelDrag() {
    pointer.current = null;
    setDragX(0);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    cancelDrag();
    const x = event.clientX - start.x;
    if (Math.abs(x) >= 64 && Math.abs(x) > Math.abs(event.clientY - start.y)) void answer(x > 0);
  }

  if (!word) return (
    <div role="status" className="card flex flex-col items-center gap-3 py-8 text-center">
      <Emoji3D emoji="🎉" size={72} className="animate-bounce-in" />
      <p className="font-display text-lg font-extrabold">Bạn đã lướt hết các từ cần học của chủ đề này.</p>
    </div>
  );

  return (
    <section className="mx-auto max-w-md space-y-3 overflow-x-clip px-2 py-1" aria-label="Lướt thẻ từ vựng">
      <p role="status" className="text-center text-sm font-bold text-muted">Thẻ {index + 1}/{deck.length}</p>
      <div className="h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(100 * index) / deck.length}%` }} />
      </div>
      <div
        className="card relative min-h-60 touch-pan-y select-none text-center shadow-lift"
        style={{ transform: `translateX(${dragX}px) rotate(${dragX / 22}deg)` }}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        onPointerLeave={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) cancelDrag(); }}
      >
        <button type="button" className="grid min-h-52 w-full content-center gap-2 p-5" onClick={() => setFlipped((value) => !value)}>
          <span lang="en" className="font-display text-3xl font-black">{word.word}</span>
          {!!word.ipa && <span className="font-ipa text-muted">{word.ipa}</span>}
          {flipped && (
            <>
              <span className="text-xl font-bold text-brand-700 dark:text-brand-300">{word.meaningVi}</span>
              {word.example && <span lang="en" className="text-sm">{word.example}</span>}
              {word.exampleVi && <span className="text-sm text-muted">{word.exampleVi}</span>}
            </>
          )}
          <span className="text-xs font-semibold text-muted">{flipped ? 'Ẩn nghĩa' : 'Lật thẻ xem nghĩa'}</span>
        </button>
        {canPronounce() && (
          <button data-no-drag type="button" className="btn-ghost mb-3" onClick={() => pronounce(word.word)}>Nghe phát âm</button>
        )}
      </div>
      <div className="flex justify-center gap-3">
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => void answer(false)}>← Chưa biết</button>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void answer(true)}>Đã biết →</button>
      </div>
      {error && <p role="alert" className="error text-center text-sm">{error}</p>}
    </section>
  );
}
