import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Play, Plus, Volume2 } from 'lucide-react';
import { listWords } from '../api/words.ts';
import { speak } from '../lib/speak.ts';
import type { Word, WordStatus } from '../types/words.ts';
import WordDetail from '../components/word/WordDetail.tsx';
import AddWordForm from '../components/word/AddWordForm.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';

const TABS: { key: WordStatus | ''; label: string }[] = [
  { key: '', label: 'Tất cả' },
  { key: 'new', label: 'Mới' },
  { key: 'learning', label: 'Đang học' },
  { key: 'known', label: 'Đã thuộc' },
];

const SOURCE_LABELS: Record<'video' | 'manual' | 'topic', string> = {
  video: 'Video',
  manual: 'Thêm tay',
  topic: 'Chủ đề',
};

/** Xuất danh sách từ vựng ra file CSV (có BOM để Excel đọc đúng tiếng Việt). */
function downloadCsv(items: Word[]) {
  const esc = (s: string) => `"${s.replaceAll('"', '""')}"`;
  const rows = [
    ['word', 'ipa', 'meaning', 'sentence'],
    ...items.map((w) => [w.word, w.ipa, w.meaningVi, w.sentence]),
  ];
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: 'so-tu.csv',
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Đợi người dùng ngừng gõ 300ms mới gọi API để giảm tải. */
function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function Notebook() {
  const [text, setText] = useState('');
  const q = useDebounced(text);
  const [status, setStatus] = useState<WordStatus | ''>('');
  const [sort, setSort] = useState('newest');
  const [open, setOpen] = useState<Word | null>(null);
  const [adding, setAdding] = useState(false);

  const list = useQuery({
    queryKey: ['words', q, status, sort],
    queryFn: () => listWords({ q, status, sort }),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Tìm từ hoặc nghĩa"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="button" className="btn-primary shrink-0" onClick={() => setAdding(true)}>
          <Plus size={18} /> Thêm từ
        </button>
        {!!list.data?.items.length && (
          <button
            type="button"
            className="btn-ghost shrink-0"
            onClick={() => downloadCsv(list.data!.items)}
          >
            <Download size={18} /> Xuất CSV
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={status === t.key ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setStatus(t.key)}
          >
            {t.label}
          </button>
        ))}
        <select
          className="input ml-auto w-auto"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sắp xếp"
        >
          <option value="newest">Mới nhất</option>
          <option value="az">A → Z</option>
          <option value="due">Sắp đến hạn ôn</option>
        </select>
      </div>

      {list.isLoading && <Spinner />}
      {list.error && <ErrorBox error={list.error} onRetry={list.refetch} />}
      {list.data && !list.data.items.length && (
        <Empty
          title="Sổ từ đang trống"
          hint="Xem video và bấm vào từ trong phụ đề để lưu"
          action={
            <Link className="btn-primary" to="/explore">
              Xem video
            </Link>
          }
        />
      )}

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.data?.items.map((w) => (
          <li
            key={w.id}
            className="card cursor-pointer hover:border-indigo-400"
            onClick={() => setOpen(w)}
          >
            <div className="flex items-center gap-2">
              <b className="text-lg">{w.word}</b>
              <span className="font-mono text-sm text-slate-500">{w.ipa}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                {SOURCE_LABELS[w.source]}
              </span>
              <button
                type="button"
                className="btn-ghost ml-auto p-1.5"
                aria-label="Nghe"
                onClick={(e) => {
                  e.stopPropagation();
                  speak(w.word, w.audio);
                }}
              >
                <Volume2 size={16} />
              </button>
            </div>
            <p>{w.meaningVi}</p>
            {w.sentence && (
              <p className="mt-1 line-clamp-2 text-sm italic text-slate-500">
                “{w.sentence}”
                {w.videoId && (
                  <Link
                    className="ml-1.5 inline-flex items-center gap-0.5 text-indigo-600 not-italic hover:underline"
                    onClick={(e) => e.stopPropagation()}
                    to={`/watch/${w.videoId}?t=${Math.floor(w.videoTime ?? 0)}`}
                  >
                    <Play size={13} /> xem
                  </Link>
                )}
              </p>
            )}
          </li>
        ))}
      </ul>

      {open && <WordDetail word={open} onClose={() => setOpen(null)} />}
      {adding && <AddWordForm onClose={() => setAdding(false)} />}
    </div>
  );
}
