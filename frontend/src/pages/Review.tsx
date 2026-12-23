import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, RotateCcw } from 'lucide-react';
import { getDue, rate } from '../api/review.ts';
import { updateWord } from '../api/words.ts';
import Flashcard from '../components/review/Flashcard.tsx';
import RatingButtons from '../components/review/RatingButtons.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { speak } from '../lib/speak.ts';
import type { ReviewCard } from '../types/review.ts';

export default function Review() {
  const queryClient = useQueryClient();
  const due = useQuery({ queryKey: ['review', 'due'], queryFn: getDue, staleTime: 0 });
  const [queue, setQueue] = useState<ReviewCard[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState({ attempts: 0, xp: 0 });

  useEffect(() => {
    if (due.data && queue === null) setQueue(due.data.cards);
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
      setCompleted((current) => ({
        attempts: current.attempts + 1,
        xp: current.xp + result.xp,
      }));
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });
  const known = useMutation({
    mutationFn: () => updateWord(card!.id, { known: true }),
    onSuccess: () => {
      setQueue((current) => current?.slice(1) ?? []);
      setFlipped(false);
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!card || grade.isPending || event.repeat) return;
      if (event.target instanceof HTMLElement && (
        event.target.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(event.target.tagName)
      )) return;
      if (event.key === ' ') {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (flipped && ['1', '2', '3', '4'].includes(event.key)) {
        grade.mutate(Number(event.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [card, flipped, grade.isPending, grade.mutate]);

  if (due.isError) return <ErrorBox error={due.error} onRetry={() => void due.refetch()} />;
  if (due.isPending || queue === null) return <Spinner />;

  if (!card) {
    return completed.attempts ? (
      <Empty
        title="Xong phiên ôn hôm nay!"
        hint={`Đã ôn ${completed.attempts} lượt · +${completed.xp} XP`}
        action={<Link className="btn-primary" to="/practice">Luyện tập thêm</Link>}
      />
    ) : (
      <Empty
        title="Không có thẻ nào cần ôn"
        hint="Lưu thêm từ từ video hoặc bộ chủ đề"
        action={<Link className="btn-primary" to="/topics">Bộ từ chủ đề</Link>}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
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
            disabled={grade.isPending || known.isPending}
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
        disabled={grade.isPending || known.isPending}
        onClick={() => known.mutate()}
      >
        <Check size={17} /> Tôi đã thuộc từ này, bỏ khỏi lịch ôn
      </button>
      <button
        type="button"
        className="muted mx-auto flex items-center gap-1 text-xs"
        onClick={() => setFlipped(false)}
      >
        <RotateCcw size={13} /> Phím tắt: Space để lật · 1–4 để chấm điểm
      </button>
    </div>
  );
}
