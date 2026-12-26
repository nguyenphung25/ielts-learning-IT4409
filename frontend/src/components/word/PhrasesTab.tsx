import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Trash2, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { deletePhrase, listPhrases, savePhrase } from '../../api/words.ts';
import { speak } from '../../lib/speak.ts';
import Empty from '../ui/Empty.tsx';
import ErrorBox from '../ui/ErrorBox.tsx';
import Spinner from '../ui/Spinner.tsx';

const EMPTY = { phrase: '', meaningVi: '', sentence: '', note: '' };
const FIELDS = [
  { key: 'phrase', label: 'Mẫu câu hoặc cụm từ tiếng Anh', max: 300 },
  { key: 'meaningVi', label: 'Nghĩa tiếng Việt (để trống để tự dịch)', max: 500 },
  { key: 'sentence', label: 'Câu ví dụ (tuỳ chọn)', max: 500 },
  { key: 'note', label: 'Ghi chú (tuỳ chọn)', max: 1000 },
] as const;

export default function PhrasesTab() {
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY);
  const q = search.trim();

  const list = useQuery({
    queryKey: ['phrases', q],
    queryFn: () => listPhrases(q),
    placeholderData: (previous) => previous,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['phrases'] });
  const add = useMutation({
    mutationFn: () => savePhrase(form),
    onSuccess: () => {
      toast.success('Đã thêm mẫu câu.');
      setForm(EMPTY);
      return refresh();
    },
  });
  const remove = useMutation({
    mutationFn: deletePhrase,
    onSuccess: () => {
      toast.success('Đã xoá mẫu câu.');
      return refresh();
    },
  });

  return (
    <div className="space-y-3">
      <form
        className="card space-y-3"
        aria-label="Thêm mẫu câu"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {FIELDS.map((field) => (
            <input
              key={field.key}
              className="input"
              aria-label={field.label}
              placeholder={field.label}
              maxLength={field.max}
              required={field.key === 'phrase'}
              value={form[field.key]}
              onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
            />
          ))}
        </div>
        {add.error && <p role="alert" className="error text-sm">{add.error.message}</p>}
        <button type="submit" className="btn-primary" disabled={!form.phrase.trim() || add.isPending}>
          {add.isPending ? 'Đang lưu…' : 'Thêm mẫu câu'}
        </button>
      </form>

      <input
        type="search"
        className="input"
        maxLength={60}
        aria-label="Tìm mẫu câu"
        placeholder="Tìm mẫu câu, nghĩa hoặc ghi chú"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {list.isLoading && <Spinner />}
      {list.error && <ErrorBox error={list.error} onRetry={list.refetch} />}
      {remove.error && <p role="alert" className="error text-sm">{remove.error.message}</p>}
      {list.data && !list.data.items.length && (
        <Empty title={q ? 'Không tìm thấy mẫu câu' : 'Chưa có mẫu câu nào'} hint={q ? undefined : 'Thêm cụm từ hay để ôn lại khi nói và viết'} />
      )}

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.data?.items.map((item) => (
          <li key={item.id} className="card card-hover space-y-1 p-4">
            <div className="flex items-start gap-2">
              <b lang="en" className="flex-1 font-display text-lg font-extrabold">{item.phrase}</b>
              <button type="button" className="btn-ghost press size-10 shrink-0 p-0" aria-label={`Nghe ${item.phrase}`} onClick={() => speak(item.phrase)}>
                <Volume2 size={16} />
              </button>
              <button
                type="button"
                className="btn-ghost size-10 shrink-0 p-0 text-red-600 dark:text-red-400"
                aria-label={`Xoá ${item.phrase}`}
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Xoá mẫu câu "${item.phrase}"?`)) remove.mutate(item.id);
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <p className="font-semibold">{item.meaningVi || 'Chưa có nghĩa tiếng Việt'}</p>
            {item.sentence && <p lang="en" className="muted text-sm italic">“{item.sentence}”</p>}
            {item.note && <p className="muted text-sm">{item.note}</p>}
            {item.videoId && (
              <Link className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline dark:text-brand-300" to={`/watch/${item.videoId}?t=${Math.floor(item.videoTime ?? 0)}`}>
                <Play size={13} /> Xem trong video
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
