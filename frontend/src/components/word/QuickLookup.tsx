import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Search, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';
import { lookup, saveWord } from '../../api/words.ts';
import { speak } from '../../lib/speak.ts';
import type { LookupResult } from '../../types/words.ts';
import Spinner from '../ui/Spinner.tsx';

function Result({ term }: { term: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['lookup', term.toLowerCase(), ''], queryFn: () => lookup(term), staleTime: 60_000 });
  const save = useMutation({
    mutationFn: (d: LookupResult) =>
      saveWord({
        word: d.word,
        meaningVi: d.meaningVi,
        ipa: d.ipa,
        audio: d.audio,
        pos: d.definitions[0]?.pos,
        definition: d.definitions[0]?.definition,
        source: 'manual',
      }),
    onSuccess: ({ word, created }) => {
      toast.success(created ? `Đã lưu “${word.word}” vào sổ từ` : `“${word.word}” đã có trong sổ từ`);
      void qc.invalidateQueries({ queryKey: ['lookup', term.toLowerCase()] });
      void qc.invalidateQueries({ queryKey: ['words'] });
      void qc.invalidateQueries({ queryKey: ['home'] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) {
    return (
      <div role="alert" className="py-4 text-center">
        <p className="error text-sm font-medium">{q.error?.message ?? 'Không tra được từ này.'}</p>
        <button type="button" className="btn-ghost mt-3" onClick={() => void q.refetch()}>Thử lại</button>
      </div>
    );
  }
  const d = q.data;
  const saved = !!d.saved || save.isSuccess;
  return (
    <div className="animate-fade-in">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl font-black break-words text-ink">{d.word}</p>
          {d.ipa && <p className="font-ipa text-muted">{d.ipa}</p>}
        </div>
        <button type="button" className="btn-ghost size-10 shrink-0 p-0" aria-label="Nghe phát âm" title="Nghe phát âm"
          onClick={() => speak(d.word, d.audio)}>
          <Volume2 size={18} />
        </button>
      </div>
      <p className="mt-2 text-lg font-semibold text-brand-700 dark:text-brand-300">{d.meaningVi || 'Chưa có nghĩa tiếng Việt'}</p>
      {d.definitions.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm">
          {d.definitions.slice(0, 4).map((x, i) => (
            <li key={i} className="rounded-xl bg-surface-2 px-3 py-2">
              <i className="text-muted">{x.pos}</i> {x.definition}
              {x.example && <span className="mt-0.5 block text-muted italic">“{x.example}”</span>}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn-primary mt-4 w-full" disabled={saved || save.isPending} onClick={() => save.mutate(d)}>
        {saved ? <Check size={18} /> : <Plus size={18} />}
        {saved ? 'Đã có trong sổ' : save.isPending ? 'Đang lưu…' : 'Lưu vào sổ từ'}
      </button>
    </div>
  );
}

function Dialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    setTerm(input.trim());
  }

  return (
    <dialog ref={ref} aria-label="Tra từ nhanh" onCancel={(e) => { e.preventDefault(); onClose(); }}
      // Phím bấm trong hộp thoại không được kích hoạt phím tắt của trang phía sau (lật thẻ, phát video…)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="mx-auto mt-[10vh] mb-auto w-[min(92vw,32rem)] animate-pop rounded-2xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-slate-950/50">
      <div className="max-h-[75dvh] overflow-y-auto p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <form onSubmit={submit} className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
            <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} maxLength={80}
              placeholder="Tra từ tiếng Anh… (Enter)" aria-label="Từ cần tra"
              className="input h-12 bg-surface-2 pl-11 text-base" />
          </form>
          <button type="button" aria-label="Đóng" onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink">
            <X size={20} />
          </button>
        </div>
        {term ? <Result key={term} term={term} /> : (
          <p className="py-6 text-center text-sm text-muted">
            Gõ một từ như <b className="text-ink">resilient</b> để xem phiên âm, nghĩa và lưu vào sổ từ.
          </p>
        )}
      </div>
    </dialog>
  );
}

interface Props {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/** Hộp tra từ nhanh: mở bằng phím "/" (ngoài ô nhập), Ctrl/⌘ + K hoặc nút trên thanh trên cùng. */
export default function QuickLookup({ open, onOpen, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing) return;
      const modK = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k';
      if (!modK) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        const el = e.target instanceof HTMLElement ? e.target : null;
        if (el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      }
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      onOpen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpen]);

  return open ? <Dialog onClose={onClose} /> : null;
}
