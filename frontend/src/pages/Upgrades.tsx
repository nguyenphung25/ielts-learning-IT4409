import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { getUpgrades, type Upgrade } from '../api/profile.ts';
import { saveWord } from '../api/words.ts';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

export default function Upgrades() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['words', 'upgrades'], queryFn: getUpgrades });
  const save = useMutation({
    mutationFn: (item: Upgrade) => saveWord({ word: item.word, meaningVi: item.vi, source: 'manual' }),
    onSuccess: (_data, item) => {
      toast.success(`Đã thêm “${item.word}” vào sổ từ.`);
      void queryClient.invalidateQueries({ queryKey: ['words'] });
    },
    onError: (error) => toast.error(error.message),
  });
  const needle = search.trim().toLowerCase();
  const items = query.data?.items.filter((entry) =>
    !needle || entry.basic.includes(needle) || entry.upgrades.some((item) => item.word.includes(needle))) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Nâng band từ cơ bản</h1>
          <p className="muted text-sm">Thay những từ quá quen bằng cách nói chính xác hơn.</p>
        </div>
        <Link to="/practice?mode=upgrade" className="btn-primary">Luyện 10 câu</Link>
      </header>
      <label className="sr-only" htmlFor="upgrade-search">Tìm từ</label>
      <input id="upgrade-search" className="input" type="search" placeholder="Tìm từ (good, important…)" value={search}
        onChange={(event) => setSearch(event.target.value)} />

      {query.isLoading && <Spinner />}
      {query.error && <ErrorBox error={query.error} onRetry={() => query.refetch()} />}
      {query.data && !items.length && <Empty title="Không tìm thấy từ phù hợp" hint="Thử một từ khác." />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((entry) => (
          <section key={`${entry.basic}-${entry.pos}`} className="card space-y-3">
            <h2 className="text-lg font-black">
              {entry.basic} <span className="muted text-xs font-semibold">{entry.pos}</span>
            </h2>
            <ul className="space-y-2">
              {entry.upgrades.map((item) => (
                <li key={item.word} className="flex items-start gap-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link className="font-bold text-brand-600" to={`/profile/${encodeURIComponent(item.word)}`}>{item.word}</Link>
                    <span> — {item.vi}</span>
                    <p className="muted text-xs">{item.note}</p>
                  </div>
                  <button type="button" className="btn-ghost !px-2"
                    disabled={item.inNotebook || save.isPending}
                    aria-label={item.inNotebook ? `${item.word} đã có trong sổ` : `Thêm ${item.word} vào sổ`}
                    onClick={() => save.mutate(item)}>
                    {item.inNotebook ? <Check size={16} /> : <Plus size={16} />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
