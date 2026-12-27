import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { Check } from 'lucide-react';
import { getTopics } from '../../api/practice.ts';
import { cn } from '../../lib/cn.ts';
import type { NotebookFilter, PracticeMode, SessionInput } from '../../types/practice.ts';
import { Emoji3D } from '../ui/Emoji3D.tsx';

interface SetupFormProps {
  onStart: (input: SessionInput) => void;
  pending: boolean;
  error?: Error | null;
}

const modes: Array<{ value: PracticeMode; title: string; description: string; emoji: string; tone: string }> = [
  { value: 'choice', title: 'Trắc nghiệm nghĩa', description: 'Chọn nghĩa tiếng Việt phù hợp', emoji: '🎯', tone: 'from-brand-100 dark:from-brand-500/25' },
  { value: 'cloze', title: 'Điền từ vào câu', description: 'Tìm từ còn thiếu trong câu', emoji: '🧩', tone: 'from-amber-100 dark:from-amber-500/25' },
  { value: 'listen', title: 'Nghe & gõ', description: 'Nghe phát âm rồi nhập từ', emoji: '🎧', tone: 'from-sky-100 dark:from-sky-500/25' },
  { value: 'spelling', title: 'Gõ chính tả', description: 'Đọc nghĩa rồi viết đúng từ', emoji: '✍️', tone: 'from-rose-100 dark:from-rose-500/25' },
  { value: 'match', title: 'Ghép cặp Từ – Nghĩa', description: 'Nối từ với nghĩa càng nhanh càng tốt', emoji: '🃏', tone: 'from-emerald-100 dark:from-emerald-500/25' },
  { value: 'collocation', title: 'Collocation', description: 'Chọn từ đi cùng tự nhiên nhất', emoji: '🔗', tone: 'from-brand-100 dark:from-brand-500/25' },
  { value: 'wordform', title: 'Dạng từ', description: 'Điền đúng dạng trong họ từ', emoji: '🌱', tone: 'from-emerald-100 dark:from-emerald-500/25' },
  { value: 'synonym', title: 'Ghép từ đồng nghĩa', description: 'Nối từ với từ cùng nghĩa', emoji: '🔁', tone: 'from-sky-100 dark:from-sky-500/25' },
  { value: 'upgrade', title: 'Nâng band', description: 'Thay từ cơ bản bằng từ hay hơn', emoji: '🚀', tone: 'from-amber-100 dark:from-amber-500/25' },
  { value: 'mixed', title: 'Trộn tổng hợp', description: 'Nhiều dạng bài xen kẽ', emoji: '🎲', tone: 'from-rose-100 dark:from-rose-500/25' },
];

const sources = [
  { value: 'notebook', title: 'Sổ từ của tôi', description: 'Từ vựng bạn đã lưu', emoji: '📒' },
  { value: 'topic', title: 'Bộ từ chủ đề', description: 'Từ vựng theo chủ điểm IELTS', emoji: '📚' },
] as const;

const filters: Array<{ value: NotebookFilter; title: string }> = [
  { value: 'all', title: 'Tất cả' },
  { value: 'learning', title: 'Đang học' },
  { value: 'hard', title: 'Hay quên' },
  { value: 'new', title: 'Từ mới' },
];

const pill = (active: boolean) =>
  cn(
    'rounded-xl px-3.5 py-2 font-display text-sm font-extrabold transition active:scale-95',
    active ? 'bg-brand text-white' : 'bg-surface-2 text-ink hover:bg-surface-3',
  );

function Step({ number, children }: { number: number; children: string }) {
  return (
    <legend className="float-left flex w-full items-center gap-2 font-display text-lg font-extrabold">
      <span className="grid size-7 place-items-center rounded-full bg-brand text-sm text-white">{number}</span>
      {children}
    </legend>
  );
}

export default function SetupForm({ onStart, pending, error }: SetupFormProps) {
  const [searchParams] = useSearchParams();
  const [source, setSource] = useState<'notebook' | 'topic'>(
    searchParams.get('source') === 'topic' || searchParams.has('topic') ? 'topic' : 'notebook',
  );
  const [topicSlug, setTopicSlug] = useState(searchParams.get('topic') ?? '');
  const [mode, setMode] = useState<PracticeMode>(
    () => modes.find((item) => item.value === searchParams.get('mode'))?.value ?? 'choice',
  );
  const [count, setCount] = useState(10);
  const [filter, setFilter] = useState<NotebookFilter>('all');
  const [pairs, setPairs] = useState(6);
  const isMatch = mode === 'match' || mode === 'synonym';
  const usesBuiltInBank = mode === 'upgrade';
  const topics = useQuery({
    queryKey: ['topics'],
    queryFn: getTopics,
    enabled: !usesBuiltInBank && source === 'topic',
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onStart({
      source: usesBuiltInBank ? 'notebook' : source,
      mode,
      count: isMatch ? pairs : count,
      ...(!usesBuiltInBank && source === 'topic' ? { topicSlug } : { filter }),
    });
  }

  return (
    <form className="space-y-6" onSubmit={submit}>
      <fieldset className="space-y-3">
        <Step number={1}>Chọn dạng bài</Step>
        <div className="stagger clear-both grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-3">
          {modes.map((item) => {
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(item.value)}
                className={cn(
                  'card card-hover group relative overflow-hidden bg-linear-to-br to-surface to-70% text-left',
                  item.tone,
                  active && 'ring-2 ring-brand-500',
                )}
              >
                <Emoji3D emoji={item.emoji} size={64} className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
                <span className="mt-3 block font-display text-lg font-extrabold">{item.title}</span>
                <span className="muted block text-sm">{item.description}</span>
                {active && (
                  <span className="absolute right-3 top-3 grid size-7 animate-pop place-items-center rounded-full bg-brand text-white">
                    <Check size={16} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <Link to="/practice/upgrades" className="inline-block text-sm font-bold text-brand-600">Xem danh sách từ nâng band →</Link>
      </fieldset>

      <div className="card space-y-5">
        {usesBuiltInBank ? (
          <div className="rounded-2xl border border-brand-500/30 bg-brand-500/8 p-4 text-sm">
            <p className="font-display text-base font-extrabold text-ink">Bộ câu Nâng band IELTS có sẵn</p>
            <p className="muted mt-1">
              Dạng bài <strong>Nâng band</strong> dùng ngân hàng từ vựng thay thế Band 7–8+ có sẵn — bạn có thể luyện ngay kể cả khi sổ từ mới có ít từ.
            </p>
          </div>
        ) : (
          <>
            <fieldset className="space-y-3">
              <Step number={2}>Chọn nguồn từ vựng</Step>
              <div className="clear-both grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                {sources.map((item) => (
                  <label
                    key={item.value}
                    className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-line p-3 transition-colors hover:border-brand-300 has-checked:border-brand-500 has-checked:bg-brand-50 has-focus-visible:outline-2 has-focus-visible:outline-brand-500 dark:has-checked:bg-brand-950"
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="source"
                      value={item.value}
                      checked={source === item.value}
                      onChange={() => setSource(item.value)}
                    />
                    <Emoji3D emoji={item.emoji} size={44} />
                    <span>
                      <b className="block font-display">{item.title}</b>
                      <small className="muted">{item.description}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {source === 'notebook' ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc từ trong sổ">
                {filters.map((item) => (
                  <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)} className={pill(filter === item.value)}>
                    {item.title}
                  </button>
                ))}
              </div>
            ) : topics.isPending ? (
              <p className="muted text-sm">Đang tải chủ đề…</p>
            ) : topics.isError ? (
              <p className="error text-sm" role="alert">{topics.error.message}</p>
            ) : (
              <div className="scrollbar-thin grid max-h-64 grid-cols-1 gap-2 overflow-y-auto p-1 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Chủ đề">
                {topics.data.map((topic) => (
                  <button
                    key={topic.slug}
                    type="button"
                    aria-pressed={topicSlug === topic.slug}
                    onClick={() => setTopicSlug(topic.slug)}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border-2 p-2.5 text-left text-sm font-bold transition-colors',
                      topicSlug === topic.slug ? 'border-brand-500 bg-brand-50 dark:bg-brand-950' : 'border-line hover:border-brand-300',
                    )}
                  >
                    <Emoji3D emoji={topic.icon} size={28} />
                    <span className="min-w-0 flex-1">{topic.nameVi || topic.name}</span>
                    <span className="muted text-xs">{topic.wordCount}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="block text-sm font-bold">{isMatch ? 'Số cặp' : 'Số câu'}</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label={isMatch ? 'Số cặp' : 'Số câu'}>
              {(isMatch ? [4, 5, 6, 7, 8] : [5, 10, 15, 20, 30]).map((value) => {
                const active = value === (isMatch ? pairs : count);
                return (
                  <button key={value} type="button" aria-pressed={active} onClick={() => (isMatch ? setPairs : setCount)(value)} className={cn(pill(active), 'min-w-11')}>
                    {value}
                  </button>
                );
              })}
            </div>
          </div>
          <button type="submit" className="btn-primary !min-h-12 !px-8 !text-base" disabled={pending || (!usesBuiltInBank && source === 'topic' && (!topicSlug || topics.isError || topics.isPending))}>
            {pending ? 'Đang tạo bài…' : 'Bắt đầu luyện tập'} <span aria-hidden="true">→</span>
          </button>
        </div>
        {!usesBuiltInBank && source === 'topic' && !topicSlug && <p className="muted text-sm">Chọn một chủ đề để bắt đầu.</p>}
        {error && <p className="error" role="alert">{error.message}</p>}
      </div>
    </form>
  );
}
