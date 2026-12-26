import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, RotateCcw, Undo2 } from 'lucide-react';
import { getDue, getHardWords, rate, undoReview } from '../api/review.ts';
import { updateWord } from '../api/words.ts';
import Flashcard from '../components/review/Flashcard.tsx';
import RatingButtons from '../components/review/RatingButtons.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { speak } from '../lib/speak.ts';
import type { ReviewCard } from '../types/review.ts';

type ReviewMode = 'due' | 'hard';

const tabs: Array<{ value: ReviewMode; title: string }> = [
  { value: 'due', title: 'Đến hạn hôm nay' },
  { value: 'hard', title: 'Từ hay quên' },
];

export default function Review() {
  const [mode, setMode] = useState<ReviewMode>('due');

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Chế độ ôn tập">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={mode === tab.value}
            onClick={() => setMode(tab.value)}
            className={`rounded-lg px-3 py-2 text-sm font-bold ${
              mode === tab.value ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-950 dark:text-indigo-300' : 'muted'
            }`}
          >
            {tab.title}
          </button>
        ))}
      </div>
      <ReviewSession key={mode} mode={mode} />
    </div>
  );
}

function ReviewSession({ mode }: { mode: ReviewMode }) {
  const queryClient = useQueryClient();
  // gcTime 0: đổi tab thì tải lại, không dựng hàng đợi từ dữ liệu cũ
  const due = useQuery({
    queryKey: ['review', mode],
    queryFn: async () => (mode === 'due' ? (await getDue()).cards : (await getHardWords()).cards),
    staleTime: 0,
    gcTime: 0,
  });
  const [history, setHistory] = useState<Array<{ wordId: number; xp: number }>>([]);
  const [queue, setQueue] = useState<ReviewCard[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState({ attempts: 0, xp: 0 });

  useEffect(() => {
    if (due.data && queue === null) setQueue(due.data);
  }, [due.data, queue]);

  const card = queue?.[0];
  const grade = useMutation({
    mutationFn: (rating: 1 | 2 | 3 | 4) => rate(card!.id, rating),
    onSuccess: (result) => {
      setQueue((current) => {
        const remaining = current?.slice(1) ?? [];
        return result.again ? [...remaining, result.card] : remaining;
      });
      setFlipped(false);
      setHistory((current) => [...current, { wordId: result.card.id, xp: result.xp }]);
      setCompleted((current) => ({
        attempts: current.attempts + 1,
        xp: current.xp + result.xp,
      }));
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });
  const known = useMutation({
    mutationFn: () => updateWord(card!.id, { known: true }),
    onSuccess: ({ word }) => {
      setHistory((current) => current.filter((entry) => entry.wordId !== word.id));
      setQueue((current) => current?.slice(1) ?? []);
      setFlipped(false);
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });

  const undo = useMutation({
    mutationFn: undoReview,
    onSuccess: ({ card: restored }) => {
      const last = history.at(-1);
      setHistory((current) => current.slice(0, -1));
      setQueue((current) => [restored, ...(current ?? []).filter((item) => item.id !== restored.id)]);
      setFlipped(false);
      setCompleted((current) => ({
        attempts: Math.max(0, current.attempts - 1),
        xp: Math.max(0, current.xp - (last?.xp ?? 0)),
      }));
      grade.reset();
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });
  const busy = grade.isPending || known.isPending || undo.isPending;
  const canUndo = history.length > 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (busy || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (event.key === 'z' || event.key === 'Z') {
        if (canUndo) undo.mutate();
        return;
      }
      if (!card || target?.tagName === 'BUTTON') return;
      if (event.key === ' ') {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (flipped && ['1', '2', '3', '4'].includes(event.key)) {
        grade.mutate(Number(event.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [card, flipped, busy, canUndo, grade.mutate, undo.mutate]);

  if (due.isError) return <ErrorBox error={due.error} onRetry={() => void due.refetch()} />;
  if (due.isPending || queue === null) return <Spinner />;

  const undoControls = (
    <>
      {canUndo && (
        <button type="button" className="btn-ghost mx-auto flex" disabled={busy} onClick={() => undo.mutate()}>
          <Undo2 size={17} /> Hoàn tác (Z)
        </button>
      )}
      {undo.error && <p className="error text-center" role="alert">{undo.error.message}</p>}
    </>
  );

  if (!card) {
    return completed.attempts ? (
      <Empty
        title={mode === 'due' ? 'Xong phiên ôn hôm nay!' : 'Đã ôn xong các từ hay quên!'}
        hint={`Đã ôn ${completed.attempts} lượt · +${completed.xp} XP`}
        action={(
          <>
            <Link className="btn-primary" to="/practice">Luyện tập thêm</Link>
            {undoControls}
          </>
        )}
      />
    ) : mode === 'hard' ? (
      <Empty title="Chưa có từ hay quên" hint="Từ bạn quên từ 2 lần trở lên sẽ xuất hiện ở đây" />
    ) : (
      <Empty
        title="Không có thẻ nào cần ôn"
        hint="Lưu thêm từ từ video hoặc bộ chủ đề"
        action={<Link className="btn-primary" to="/topics">Bộ từ chủ đề</Link>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="muted text-xs font-extrabold tracking-widest">GHI NHỚ LÂU HƠN</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Ôn tập từ vựng</h1>
        </div>
        <span className="rounded-full bg-indigo-100 px-3 py-2 text-sm font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          Còn {queue.length} lượt
        </span>
      </header>

      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all"
          style={{ width: `${Math.min(100, (completed.attempts / (completed.attempts + queue.length)) * 100)}%` }}
        />
      </div>

      {card.lapses > 0 && (
        <p className="text-center">
          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
            Đã quên {card.lapses} lần
          </span>
        </p>
      )}

      <Flashcard
        card={card}
        flipped={flipped}
        onFlip={() => setFlipped((value) => !value)}
        onSpeak={() => speak(card.word, card.audio)}
      />

      {flipped && (
        <>
          <p className="muted text-center text-sm font-bold">Lần sau bạn muốn ôn lại khi nào?</p>
          <RatingButtons
            card={card}
            disabled={busy}
            onRate={(rating) => grade.mutate(rating)}
          />
        </>
      )}

      {(grade.error || known.error) && (
        <div className="card flex items-center justify-between gap-3 border-red-300 text-red-700" role="alert">
          <p>{grade.error?.message ?? known.error?.message}</p>
          <button
            className="btn-ghost"
            onClick={() => {
              grade.reset();
              known.reset();
            }}
          >
            Đóng
          </button>
        </div>
      )}

      <button
        type="button"
        className="btn-ghost mx-auto flex"
        disabled={busy}
        onClick={() => known.mutate()}
      >
        <Check size={17} /> Tôi đã thuộc từ này, bỏ khỏi lịch ôn
      </button>
      {undoControls}
      <button
        type="button"
        className="muted mx-auto flex items-center gap-1 text-xs"
        onClick={() => setFlipped(false)}
      >
        <RotateCcw size={13} /> Phím tắt: Space để lật · 1–4 để chấm điểm · Z để hoàn tác
      </button>
    </div>
  );
}
