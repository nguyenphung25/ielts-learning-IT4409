import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { getLastPlacement, getPlacementTest, submitPlacement, type PlacementAnswer, type PlacementResult } from '../api/placement.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

function Result({ result }: { result: PlacementResult }) {
  return (
    <section className="card space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['từ NGSL (ước lượng)', `~${result.estVocab}`],
          ['trình độ', result.cefr],
          ['band IELTS tham khảo', result.band],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-surface-2 p-3">
            <p className="font-display text-xl font-black sm:text-2xl">{value}</p>
            <p className="muted text-xs font-semibold">{label}</p>
          </div>
        ))}
      </div>
      {result.warning && <p className="error text-sm" role="alert">{result.warning}</p>}
      <ul className="space-y-2">
        {result.bands.map((band) => (
          <li key={band.key} className="text-sm">
            <div className="flex justify-between gap-2 font-bold">
              <span>{band.label}</span>
              <span className="muted">{Math.round(band.corrected * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full rounded-full bg-brand" style={{ width: `${band.corrected * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="muted text-xs">
        Báo nhầm (nhận là biết từ không có thật): {Math.round(result.falseAlarm * 100)}%. Kết quả đã trừ phần đoán mò
        và được dùng để đánh giá độ khó video. Đây chỉ là ước lượng.
      </p>
    </section>
  );
}

function Test({ items, onDone }: { items: string[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<PlacementAnswer[]>([]);
  const submit = useMutation({
    mutationFn: submitPlacement,
    onSuccess: ({ result }) => {
      queryClient.setQueryData(['placement', 'last'], { result });
      void queryClient.invalidateQueries({ queryKey: ['difficulty'] });
      onDone();
    },
  });
  const finished = answers.length === items.length;
  const word = items[answers.length];

  const answer = useCallback((known: boolean) => {
    if (finished) return;
    const next = [...answers, { word: items[answers.length], known }];
    setAnswers(next);
    if (next.length === items.length) submit.mutate(next);
  }, [answers, finished, items, submit]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'j') answer(true);
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'f') answer(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [answer]);

  if (finished) {
    return submit.error
      ? <ErrorBox error={submit.error} onRetry={() => submit.mutate(answers)} />
      : <Spinner />;
  }

  return (
    <section className="card space-y-6 text-center">
      <div>
        <p className="muted mb-2 text-sm font-bold">Từ {answers.length + 1} / {items.length}</p>
        <div className="h-3 overflow-hidden rounded-full bg-surface-3">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(answers.length / items.length) * 100}%` }} />
        </div>
      </div>
      <h2 key={word} className="wrap-anywhere animate-slide-up py-8 text-4xl font-black" aria-live="polite">{word}</h2>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-ghost !min-h-14" onClick={() => answer(false)}>← Không biết (F)</button>
        <button type="button" className="btn-primary !min-h-14" onClick={() => answer(true)}>Biết nghĩa (J) →</button>
      </div>
    </section>
  );
}

export default function Placement() {
  const last = useQuery({ queryKey: ['placement', 'last'], queryFn: getLastPlacement });
  const start = useMutation({ mutationFn: getPlacementTest });
  const items = start.data?.items;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="flex items-center gap-3">
        <Emoji3D emoji="🧭" size={56} />
        <div>
          <h1 className="text-2xl font-black">Ước lượng vốn từ</h1>
          <p className="muted text-sm">Khoảng 3 phút. Chỉ chọn “Biết” khi bạn nêu được nghĩa của từ.</p>
        </div>
      </header>

      {items ? (
        <Test items={items} onDone={() => start.reset()} />
      ) : (
        <>
          <section className="card space-y-3">
            <p className="text-sm">
              Bạn sẽ thấy lần lượt từng từ tiếng Anh, trong đó có một số từ không có thật để trừ phần đoán mò.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" disabled={start.isPending} onClick={() => start.mutate()}>
                {start.isPending ? 'Đang tạo bài…' : last.data?.result ? 'Làm lại bài test' : 'Bắt đầu'}
              </button>
              <Link to="/practice" className="btn-ghost">Đến Luyện tập</Link>
            </div>
            {start.error && <p className="error text-sm" role="alert">{start.error.message}</p>}
          </section>
          {last.isLoading && <Spinner />}
          {last.error && <ErrorBox error={last.error} onRetry={() => last.refetch()} />}
          {last.data?.result && <Result result={last.data.result} />}
        </>
      )}
    </div>
  );
}
