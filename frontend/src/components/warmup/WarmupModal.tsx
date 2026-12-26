import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { Link } from 'react-router';
import { getWarmup } from '../../api/review.ts';
import type { WarmupCard } from '../../types/review.ts';
import ErrorBox from '../ui/ErrorBox.tsx';
import Modal from '../ui/Modal.tsx';
import Spinner from '../ui/Spinner.tsx';

const reasonLabel = (card: WarmupCard) => {
  if (card.reason === 'lapse') return `Đã quên ${card.lapses} lần`;
  if (card.reason === 'new') return 'Thẻ mới';
  return card.overdueDays ? `Quá hạn ${card.overdueDays} ngày` : 'Đến hạn';
};

export function WarmupButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Khởi động ôn nhanh" title="Khởi động ôn nhanh"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink active:scale-95">
        <Zap className="size-5" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Khởi động hôm nay">
        {open && <WarmupContent onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function WarmupContent({ onClose }: { onClose: () => void }) {
  const warmup = useQuery({ queryKey: ['review', 'warmup'], queryFn: getWarmup, staleTime: 0, gcTime: 0 });

  if (warmup.isPending) return <Spinner />;
  if (warmup.isError) return <ErrorBox error={warmup.error} onRetry={() => void warmup.refetch()} />;

  const { cards, totalDue, wordsDue, minutes } = warmup.data;
  if (!cards.length) return <p className="muted">Không còn thẻ nào cần ôn. Hẹn bạn lần sau!</p>;

  return (
    <div className="space-y-4">
      <p className="muted text-sm">
        Còn <strong>{totalDue}</strong> thẻ đến hạn, khoảng {minutes} phút. Cần cứu trước:
      </p>
      <ul className="space-y-2">
        {cards.map((card) => (
          <li key={`${card.kind}-${card.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2">
            <span className="min-w-0">
              <span className="wrap-anywhere block font-bold" lang="en">{card.term}</span>
              <span className="muted wrap-anywhere block text-sm">{card.meaningVi}</span>
            </span>
            <span className="muted shrink-0 text-xs font-bold">{reasonLabel(card)}</span>
          </li>
        ))}
      </ul>
      <Link className="btn-primary w-full" to={wordsDue ? '/review' : '/review?tab=phrases'} onClick={onClose}>
        Bắt đầu ôn
      </Link>
    </div>
  );
}
