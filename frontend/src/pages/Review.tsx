import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, RotateCcw } from 'lucide-react';
import { getDue, markKnown, rate } from '../api/review.ts';
import Flashcard from '../components/review/Flashcard.tsx';
import RatingButtons from '../components/review/RatingButtons.tsx';
import { speak } from '../lib/speak.ts';
import type { ReviewCard } from '../types/review.ts';

export default function Review() {
  const queryClient = useQueryClient();
  const due = useQuery({ queryKey: ['review', 'due'], queryFn: getDue });
  const [queue, setQueue] = useState<ReviewCard[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState({ attempts: 0, xp: 0 });
  const [audioError, setAudioError] = useState('');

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
    mutationFn: () => markKnown(card!.id),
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
        setFlipped(true);
      } else if (flipped && ['1', '2', '3', '4'].includes(event.key)) {
        grade.mutate(Number(event.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [card, flipped, grade.isPending, grade.mutate]);

  async function playWord(word: string, audio: string) {
    setAudioError('');
    try {
      await speak(word, audio);
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Không thể phát âm từ này.');
    }
  }

  if (due.isError) {
    return (
      <main className="page-shell">
        <div className="notice notice--error" role="alert">
          <p>{due.error.message}</p>
          <button className="button button--secondary" onClick={() => void due.refetch()}>Thử lại</button>
        </div>
      </main>
    );
  }
  if (due.isPending || queue === null) {
    return <main className="page-shell"><div className="loading-card">Đang tải thẻ cần ôn…</div></main>;
  }

  if (!card) {
    return (
      <main className="page-shell">
        <section className="completion-card card">
          <div className="completion-card__icon"><Check size={26} /></div>
          <p className="eyebrow">{completed.attempts ? 'PHIÊN ÔN TẬP HOÀN TẤT' : 'HÔM NAY'}</p>
          <h1>{completed.attempts ? 'Làm tốt lắm!' : 'Không có thẻ nào cần ôn'}</h1>
          <p className="muted">
            {completed.attempts
              ? `Bạn đã ôn ${completed.attempts} lượt và nhận ${completed.xp} XP.`
              : 'Lưu thêm từ mới hoặc thử luyện tập với một bộ chủ đề.'}
          </p>
          <div className="button-row">
            <Link className="button button--primary" to="/practice">Luyện tập ngay</Link>
            <Link className="button button--secondary" to="/practice?source=topic">Khám phá chủ đề</Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell review-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">GHI NHỚ LÂU HƠN</p>
          <h1>Ôn tập từ vựng</h1>
        </div>
        <span className="count-pill">Còn {queue.length} lượt</span>
      </div>

      <div className="review-progress" aria-label={`Còn ${queue.length} thẻ`}>
        <span style={{ width: `${Math.min(100, (completed.attempts / (completed.attempts + queue.length)) * 100)}%` }} />
      </div>

      <Flashcard
        card={card}
        flipped={flipped}
        onFlip={() => setFlipped((value) => !value)}
        onSpeak={() => void playWord(card.word, card.audio)}
      />
      {audioError && <p className="field-error" role="status">{audioError}</p>}

      {flipped ? (
        <>
          <p className="section-label">Lần sau bạn muốn ôn lại khi nào?</p>
          <RatingButtons
            card={card}
            disabled={grade.isPending || known.isPending}
            onRate={(rating) => grade.mutate(rating)}
          />
        </>
      ) : (
        <button className="reveal-button" onClick={() => setFlipped(true)}>
          <RotateCcw size={17} /> Lật thẻ để xem nghĩa
        </button>
      )}

      {(grade.isError || known.isError) && (
        <div className="notice notice--error" role="alert">
          <p>{grade.error?.message ?? known.error?.message}</p>
          <button
            className="button button--secondary"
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
        className="known-button"
        disabled={grade.isPending || known.isPending}
        onClick={() => known.mutate()}
      >
        <Check size={17} /> Tôi đã thuộc từ này, bỏ khỏi lịch ôn
      </button>
      <p className="keyboard-hint">Phím tắt: Space để lật · 1–4 để chấm điểm</p>
    </main>
  );
}
