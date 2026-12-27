import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FolderPlus, Play, Plus, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { listWords } from '../api/words.ts';
import { speak } from '../lib/speak.ts';
import type { Word, WordStatus } from '../types/words.ts';
import AddToTopicModal from '../components/word/AddToTopicModal.tsx';
import WordDetail from '../components/word/WordDetail.tsx';
import AddWordForm from '../components/word/AddWordForm.tsx';
import PhrasesTab from '../components/word/PhrasesTab.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { cn } from '../lib/cn.ts';

const TABS: { key: WordStatus | ''; label: string }[] = [
  { key: '', label: 'Tất cả' },
  { key: 'new', label: 'Mới' },
  { key: 'learning', label: 'Đang học' },
  { key: 'known', label: 'Đã thuộc' },
];

const STATUS_STYLES: Record<WordStatus, { label: string; dot: string; badge: string }> = {
  new: { label: 'Mới', dot: 'bg-sky-500', badge: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300' },
  learning: { label: 'Đang học', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  known: { label: 'Đã thuộc', dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
};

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
  toast.success(`Đã xuất ${items.length} từ ra file CSV.`);
}

/** Xuất tệp Anki: mỗi dòng một thẻ, các cột ngăn bằng tab: từ, nghĩa, IPA, câu ví dụ. */
function downloadAnki(items: Word[]) {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, ' ');
  const text = items.map((w) => [w.word, w.meaningVi, w.ipa, w.sentence].map(clean).join('\t')).join('\n');
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })),
    download: 'so-tu-anki.txt',
  });
  a.click();
  URL.revokeObjectURL(a.href);
  toast.success(`Đã xuất ${items.length} thẻ cho Anki.`);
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
  const [tab, setTab] = useState<'words' | 'phrases'>('words');

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Emoji3D emoji="📖" size={56} />
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">Sổ từ vựng</h1>
          <p className="muted text-sm">Từ và mẫu câu bạn đã lưu để ôn lại.</p>
        </div>
      </header>
      <div role="group" aria-label="Loại nội dung" className="flex w-fit max-w-full gap-1 rounded-2xl bg-surface-2 p-1">
        {([['words', 'Từ vựng'], ['phrases', 'Mẫu câu & cụm từ']] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={cn('rounded-xl px-4 py-2 font-display text-sm font-extrabold transition', tab === key ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink')}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'words' ? <WordsTab /> : <PhrasesTab />}
    </div>
  );
}

function WordsTab() {
  const [text, setText] = useState('');
  const q = useDebounced(text);
  const [status, setStatus] = useState<WordStatus | ''>('');
  const [sort, setSort] = useState('newest');
  const [source, setSource] = useState<Word['source'] | ''>('');
  const [open, setOpen] = useState<Word | null>(null);
  const [topicTarget, setTopicTarget] = useState<Word | null>(null);
  const [adding, setAdding] = useState(false);

  const list = useQuery({
    queryKey: ['words', q, status, sort, source],
    queryFn: () => listWords({ q, status, sort, source }),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          className="input min-w-48 flex-1"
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
        {!!list.data?.items.length && (
          <button type="button" className="btn-ghost shrink-0" onClick={() => downloadAnki(list.data!.items)}>
            <Download size={18} /> Xuất Anki (.txt)
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={cn(
              'inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-bold transition',
              status === t.key ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-muted hover:text-ink',
            )}
            aria-pressed={status === t.key}
            onClick={() => setStatus(t.key)}
          >
            {t.key && <span aria-hidden="true" className={cn('size-2 rounded-full', STATUS_STYLES[t.key].dot)} />}
            {t.label}
          </button>
        ))}
        <select
          className="input ml-auto w-auto"
          value={source}
          onChange={(e) => setSource(e.target.value as Word['source'] | '')}
          aria-label="Nguồn từ"
        >
          <option value="">Mọi nguồn</option>
          <option value="video">Từ video</option>
          <option value="topic">Từ chủ đề</option>
          <option value="manual">Thêm tay</option>
        </select>
        <select
          className="input w-auto"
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
          title={q || status || source ? 'Không có từ phù hợp' : 'Sổ từ đang trống'}
          hint={q || status || source ? 'Thử đổi từ khoá hoặc bộ lọc' : 'Xem video và bấm vào từ trong phụ đề để lưu'}
          action={
            <Link className="btn-primary" to="/explore">
              Xem video
            </Link>
          }
        />
      )}

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.data?.items.map((w) => (
          <li key={w.id} className="card card-hover cursor-pointer p-4" onClick={() => setOpen(w)}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  {/* Nhấn chuột hoặc Enter đều nổi bọt lên thẻ để mở chi tiết */}
                  <button type="button" lang="en" className="text-left font-display text-xl font-extrabold">{w.word}</button>
                  <span className="font-ipa text-sm text-muted">{w.ipa}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold">
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5', STATUS_STYLES[w.status].badge)}>
                    <span aria-hidden="true" className={cn('size-1.5 rounded-full', STATUS_STYLES[w.status].dot)} />
                    {STATUS_STYLES[w.status].label}
                  </span>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">{SOURCE_LABELS[w.source]}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="btn-ghost press size-9 p-0"
                  aria-label={`Thêm ${w.word} vào chủ đề`}
                  title="Thêm vào chủ đề của tôi"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTopicTarget(w);
                  }}
                >
                  <FolderPlus size={17} />
                </button>
                <button
                  type="button"
                  className="btn-ghost press size-9 p-0"
                  aria-label="Nghe"
                  title="Nghe phát âm"
                  onClick={(e) => {
                    e.stopPropagation();
                    speak(w.word, w.audio);
                  }}
                >
                  <Volume2 size={18} />
                </button>
              </div>
            </div>
            <p className="mt-2 font-semibold">{w.meaningVi}</p>
            {w.sentence && (
              <p className="mt-1 line-clamp-2 text-sm italic text-muted">
                “{w.sentence}”
                {w.videoId && (
                  <Link
                    className="ml-1.5 inline-flex items-center gap-0.5 text-brand-600 not-italic hover:underline dark:text-brand-300"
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
      {topicTarget && <AddToTopicModal word={topicTarget} onClose={() => setTopicTarget(null)} />}
      {adding && <AddWordForm onClose={() => setAdding(false)} />}
    </div>
  );
}
