import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NotebookPen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { addNote, deleteNote, getNotes } from '../../api/videos.ts';
import type { PlayerControls } from '../../types/videos.ts';
import ErrorBox from '../ui/ErrorBox.tsx';
import Spinner from '../ui/Spinner.tsx';
import { fmtTime } from './timing.ts';

/** Ghi chú theo mốc thời gian của một video */
export default function NotesPanel({ videoId, time, player }: {
  videoId: string;
  /** Thời gian hiện tại của trình phát (giây) */
  time: number;
  player: PlayerControls;
}) {
  const [content, setContent] = useState('');
  // Mốc được chốt lúc bắt đầu gõ, video chạy tiếp không làm lệch ghi chú
  const [at, setAt] = useState<number | null>(null);
  const noteTime = at ?? time;

  const qc = useQueryClient();
  const queryKey = ['videos', 'notes', videoId];
  const notes = useQuery({ queryKey, queryFn: () => getNotes(videoId) });
  const refresh = () => qc.invalidateQueries({ queryKey });
  const add = useMutation({
    mutationFn: () => addNote(videoId, noteTime, content.trim()),
    onSuccess: () => {
      setContent('');
      setAt(null);
      toast.success('Đã thêm ghi chú');
      return refresh();
    },
  });
  const remove = useMutation({ mutationFn: (noteId: number) => deleteNote(videoId, noteId),
    onSuccess: () => {
      toast.success('Đã xoá ghi chú');
      return refresh();
    },
  });
  const error = add.error ?? remove.error;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (content.trim() && !add.isPending) add.mutate();
  }

  return (
    <section className="space-y-3 p-3" aria-label="Ghi chú">
      <form onSubmit={submit} className="space-y-2">
        <textarea
          className="input"
          rows={3}
          maxLength={2000}
          value={content}
          onChange={(e) => {
            const value = e.target.value;
            if (!value) setAt(null);
            else if (at === null) setAt(player.getTime() || time);
            setContent(value);
          }}
          placeholder="Ghi lại từ mới, cấu trúc hay…"
          aria-label="Nội dung ghi chú"
        />
        <button className="btn-primary w-full" disabled={!content.trim() || add.isPending}>
          <NotebookPen size={16} aria-hidden="true" />
          Thêm ghi chú tại {fmtTime(noteTime)}
        </button>
      </form>
      {error && <p className="error text-sm" role="alert">{error.message}</p>}
      {notes.isLoading && <Spinner />}
      {notes.error && <ErrorBox error={notes.error} onRetry={() => notes.refetch()} />}
      {notes.data && !notes.data.items.length && <p className="muted text-sm">Chưa có ghi chú nào cho video này.</p>}
      <ul className="space-y-2">
        {notes.data?.items.map((n) => (
          <li key={n.id} className="flex items-start gap-2 rounded-xl border border-line p-2">
            <button type="button" className="btn-ghost shrink-0 text-sm" title="Tua tới mốc này"
              onClick={() => player.seek(n.timeSec)}>
              {fmtTime(n.timeSec)}
            </button>
            <p className="min-w-0 flex-1 self-center break-words whitespace-pre-wrap">{n.content}</p>
            <button type="button" className="btn-ghost shrink-0" aria-label={`Xoá ghi chú tại ${fmtTime(n.timeSec)}`}
              disabled={remove.isPending} onClick={() => remove.mutate(n.id)}>
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
