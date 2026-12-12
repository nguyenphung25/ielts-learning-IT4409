import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { getTopics } from '../../api/practice.ts';
import type { PracticeMode, SessionInput } from '../../types/practice.ts';

interface SetupFormProps {
  onStart: (input: SessionInput) => void;
  pending: boolean;
  error?: Error | null;
}

const modes: Array<{ value: PracticeMode; title: string; description: string }> = [
  { value: 'choice', title: 'Trắc nghiệm nghĩa', description: 'Chọn nghĩa tiếng Việt phù hợp' },
  { value: 'cloze', title: 'Điền từ vào câu', description: 'Tìm từ còn thiếu trong câu' },
  { value: 'listen', title: 'Nghe và gõ', description: 'Nghe phát âm rồi nhập từ' },
];

export default function SetupForm({ onStart, pending, error }: SetupFormProps) {
  const [searchParams] = useSearchParams();
  const [source, setSource] = useState<'notebook' | 'topic'>(
    searchParams.get('source') === 'topic' || searchParams.has('topic') ? 'topic' : 'notebook',
  );
  const [topicSlug, setTopicSlug] = useState(searchParams.get('topic') ?? '');
  const [mode, setMode] = useState<PracticeMode>('choice');
  const [count, setCount] = useState(10);
  const topics = useQuery({
    queryKey: ['topics'],
    queryFn: getTopics,
    enabled: source === 'topic',
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onStart({ source, mode, count, ...(source === 'topic' ? { topicSlug } : {}) });
  }

  return (
    <form className="card space-y-6" onSubmit={submit}>
      <fieldset className="space-y-3">
        <legend className="text-sm font-extrabold">1. Chọn nguồn từ vựng</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 has-checked:border-indigo-400 has-checked:bg-indigo-50 dark:border-slate-700 dark:has-checked:bg-indigo-950">
            <input
              type="radio"
              name="source"
              value="notebook"
              checked={source === 'notebook'}
              onChange={() => setSource('notebook')}
            />
            <span><b className="block text-sm">Sổ từ của tôi</b><small className="muted">Từ vựng bạn đã lưu</small></span>
          </label>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 has-checked:border-indigo-400 has-checked:bg-indigo-50 dark:border-slate-700 dark:has-checked:bg-indigo-950">
            <input
              type="radio"
              name="source"
              value="topic"
              checked={source === 'topic'}
              onChange={() => setSource('topic')}
            />
            <span><b className="block text-sm">Bộ từ chủ đề</b><small className="muted">Từ vựng theo chủ điểm IELTS</small></span>
          </label>
        </div>
      </fieldset>

      {source === 'topic' && (
        <label className="block space-y-2">
          <span className="text-sm font-bold">Chủ đề</span>
          {topics.isPending ? (
            <span className="muted block text-sm">Đang tải chủ đề…</span>
          ) : topics.isError ? (
            <span className="error block text-sm" role="alert">{topics.error.message}</span>
          ) : (
            <select
              className="input"
              value={topicSlug}
              onChange={(event) => setTopicSlug(event.target.value)}
              required
            >
              <option value="">Chọn một chủ đề</option>
              {topics.data.map((topic) => (
                <option key={topic.slug} value={topic.slug}>{topic.nameVi || topic.name}</option>
              ))}
            </select>
          )}
        </label>
      )}

      <fieldset className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-700">
        <legend className="text-sm font-extrabold">2. Chọn dạng bài</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {modes.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={mode === item.value}
              onClick={() => setMode(item.value)}
              className={`min-h-24 rounded-xl border p-3 text-left transition-colors ${
                mode === item.value
                  ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-950'
                  : 'border-slate-200 hover:border-indigo-300 dark:border-slate-700'
              }`}
            >
              <b className="block text-sm">{item.title}</b>
              <small className="muted mt-1 block">{item.description}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-700">
        <label className="block space-y-2 sm:w-36">
          <span className="text-sm font-bold">Số câu</span>
          <select className="input" value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[5, 10, 15, 20, 30].map((value) => <option key={value} value={value}>{value} câu</option>)}
          </select>
        </label>
        <button
          type="submit"
          className="btn-primary"
          disabled={pending || (source === 'topic' && (!topicSlug || topics.isError || topics.isPending))}
        >
          {pending ? 'Đang tạo bài…' : 'Bắt đầu luyện tập'} <span aria-hidden="true">→</span>
        </button>
      </div>
      {error && <p className="error" role="alert">{error.message}</p>}
    </form>
  );
}
