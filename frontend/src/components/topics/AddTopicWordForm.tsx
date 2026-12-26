import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { addCustomWord } from '../../api/topics.ts';
import { refreshTopic } from './refresh-topic.ts';

const EMPTY = { word: '', meaningVi: '', ipa: '', example: '' };
const FIELDS = [
  { key: 'word', label: 'Từ tiếng Anh', max: 60, required: true },
  { key: 'meaningVi', label: 'Nghĩa tiếng Việt', max: 300, required: true },
  { key: 'ipa', label: 'IPA (tuỳ chọn)', max: 100, required: false },
  { key: 'example', label: 'Câu ví dụ (tuỳ chọn)', max: 500, required: false },
] as const;

export default function AddTopicWordForm({ slug }: { slug: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const add = useMutation({
    mutationFn: () => addCustomWord(slug, form),
    onSuccess: () => {
      toast.success('Đã thêm từ vào bộ.');
      setForm(EMPTY);
      return refreshTopic(client, slug);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <form className="card space-y-3 p-4" onSubmit={submit} aria-label="Thêm từ vào bộ">
      <h2 className="font-extrabold">Thêm từ vào bộ</h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <input
            key={field.key}
            className="input"
            aria-label={field.label}
            placeholder={field.label}
            maxLength={field.max}
            required={field.required}
            value={form[field.key]}
            onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
          />
        ))}
      </div>
      {add.isError && <p role="alert" className="error text-sm">{add.error.message}</p>}
      <button type="submit" className="btn-primary" disabled={!form.word.trim() || !form.meaningVi.trim() || add.isPending}>
        {add.isPending ? 'Đang thêm…' : 'Thêm từ'}
      </button>
    </form>
  );
}
