import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { getDue, getDuePhrases, getHardWords, rate, ratePhrase, undoReview } from '../api/review.ts';
import { updateWord } from '../api/words.ts';
import Flashcard from '../components/review/Flashcard.tsx';
import RatingButtons from '../components/review/RatingButtons.tsx';
import { Celebration } from '../components/ui/Celebration.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { Term } from '../components/ui/Term.tsx';
import { cn } from '../lib/cn.ts';
import { speak } from '../lib/speak.ts';
import type { ReviewCard } from '../types/review.ts';

type ReviewMode = 'due' | 'hard' | 'phrases';

const loadCards: Record<ReviewMode, () => Promise<{ cards: ReviewCard[] }>> = {
  due: getDue,
  hard: getHardWords,
  phrases: getDuePhrases,
};

const tabs: Array<{ value: ReviewMode; title: string }> = [
  { value: 'due', title: 'Đến hạn hôm nay' },
  { value: 'hard', title: 'Từ hay quên' },
  { value: 'phrases', title: 'Mẫu câu' },
];

export default function Review() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const mode: ReviewMode = tab === 'hard' || tab === 'phrases' ? tab : 'due';
  const setMode = (next: ReviewMode) => setParams(next === 'due' ? {} : { tab: next }, { replace: true });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <p className="muted text-xs font-extrabold tracking-widest">GHI NHỚ LÂU HƠN</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Ôn tập từ vựng</h1>
        <p className="muted mt-1 text-sm">
          Lịch ôn được tính bằng <Term k="fsrs">FSRS</Term> — chấm thật lòng để lịch ôn chính xác nhất.
        </p>
      </header>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1" role="group" aria-label="Chế độ ôn tập">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={mode === tab.value}
            onClick={() => setMode(tab.value)}
            className={cn(
              'rounded-xl px-2 py-2 font-display sm:px-3 text-sm font-extrabold transition-all',
              mode === tab.value ? 'bg-surface text-brand-700 shadow-soft dark:text-brand-300' : 'muted hover:text-ink',
            )}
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
    queryFn: async () => (await loadCards[mode]()).cards,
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
    mutationFn: (rating: 1 | 2 | 3 | 4) => (mode === 'phrases' ? ratePhrase : rate)(card!.id, rating),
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
      toast.success('Đã đánh dấu thuộc từ');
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
      toast.success('Đã hoàn tác lượt chấm');
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });
  const busy = grade.isPending || known.isPending || undo.isPending;
  // Hoàn tác chỉ hỗ trợ thẻ từ
  const canUndo = mode !== 'phrases' && history.length > 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (busy || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (event.key === 'z' || event.key === 'Z') {
        if (canUndo) undo.mutate();
        return;
      }
      if (!card) return;
      if (event.key === ' ') {
        // Space trên nút hoặc liên kết đang được focus thuộc về phần tử đó, không lật thẻ
        if (target?.tagName === 'BUTTON' || target?.tagName === 'A') return;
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
      <div className="card">
        <Celebration
          emoji="🎉"
          title={mode === 'due' ? 'Xong phiên ôn hôm nay!' : mode === 'hard' ? 'Đã ôn xong các từ hay quên!' : 'Đã ôn xong mẫu câu!'}
          description={`Đã ôn ${completed.attempts} lượt · +${completed.xp} XP`}
        >
          <Link className="btn-primary" to="/practice">Luyện tập thêm</Link>
          {undoControls}
        </Celebration>
      </div>
    ) : mode === 'hard' ? (
      <Empty title="Chưa có từ hay quên" hint="Từ bạn quên từ 2 lần trở lên sẽ xuất hiện ở đây" />
    ) : mode === 'phrases' ? (
      <Empty title="Không có mẫu câu nào cần ôn" hint="Lưu mẫu câu khi xem video để ôn tại đây"
        action={<Link className="btn-primary" to="/explore">Khám phá video</Link>} />
    ) : (
      <Empty
        title="Không có thẻ nào cần ôn"
        hint="Lưu thêm từ từ video hoặc bộ chủ đề"
        action={<Link className="btn-primary" to="/topics">Bộ từ chủ đề</Link>}
      />
    );
  }

  const progress = (completed.attempts / (completed.attempts + queue.length)) * 100;

  return (
    <div className="space-y-4">
      <div>
        <div className="muted mb-2 flex justify-between text-sm font-bold">
          <span>Đã ôn {completed.attempts} lượt</span>
          <span>Còn {queue.length} lượt</span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-surface-3"
          role="progressbar"
          aria-label="Tiến độ phiên ôn"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div className="shine h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* key theo lượt: thẻ mới hiện ngay mặt trước, không xoay ngược làm lộ đáp án */}
      <Flashcard
        key={`${card.id}-${completed.attempts}`}
        card={card}
        flipped={flipped}
        onFlip={() => setFlipped((value) => !value)}
        onSpeak={() => speak(card.word, card.audio)}
      />

      {flipped ? (
        <div className="animate-fade-in space-y-3">
          <p className="muted flex items-center justify-center gap-1.5 text-center text-sm font-bold">
            Lần sau bạn muốn ôn lại khi nào? <Term k="ratings" icon />
          </p>
          <RatingButtons
            card={card}
            disabled={busy}
            onRate={(rating) => grade.mutate(rating)}
          />
        </div>
      ) : (
        <button type="button" className="btn-primary mx-auto flex w-full max-w-2xl" onClick={() => setFlipped(true)}>
          Hiện đáp án
        </button>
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

      {mode !== 'phrases' && (
        <button
          type="button"
          className="btn-ghost mx-auto flex"
          disabled={busy}
          onClick={() => known.mutate()}
        >
          <Check size={17} /> Tôi đã thuộc từ này, bỏ khỏi lịch ôn
        </button>
      )}
      {undoControls}
      <p className="muted text-center text-xs">Phím tắt: Space để lật · 1–4 để chấm điểm{mode !== 'phrases' && ' · Z để hoàn tác'}</p>
    </div>
  );
}
