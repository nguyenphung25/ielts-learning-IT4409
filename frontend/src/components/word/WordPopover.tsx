import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';
import { lookup, saveWord } from '../../api/words.ts';
import { speak } from '../../lib/speak.ts';
import type { Sentence } from '../../types/videos.ts';
import Spinner from '../ui/Spinner.tsx';

const POPOVER_WIDTH = 340;

export default function WordPopover({
  word,
  sentence,
  videoId,
  anchor,
  onClose,
}: {
  word: string;
  sentence: Sentence;
  videoId: string;
  anchor: DOMRect;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ['lookup', word.toLowerCase(), sentence.text],
    queryFn: () => lookup(word, sentence.text),
    staleTime: Infinity,
  });

  const save = useMutation({
    mutationFn: () => {
      const d = q.data!;
      return saveWord({
        word: d.word,
        meaningVi: d.meaningVi,
        ipa: d.ipa,
        audio: d.audio,
        pos: d.definitions[0]?.pos,
        definition: d.definitions[0]?.definition,
        sentence: sentence.text,
        sentenceVi: d.sentenceVi,
        videoId,
        videoTime: sentence.start,
        source: 'video',
      });
    },
    onSuccess: () => {
      toast.success('Đã lưu từ vào sổ!');
      qc.invalidateQueries({ queryKey: ['lookup', word.toLowerCase()] });
      qc.invalidateQueries({ queryKey: ['words'] });
      qc.invalidateQueries({ queryKey: ['home'] });
    },
  });

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const timer = setTimeout(() => document.addEventListener('pointerdown', onDown), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const mobile = window.innerWidth < 640;
  const left = Math.min(
    Math.max(8, anchor.left + anchor.width / 2 - POPOVER_WIDTH / 2),
    window.innerWidth - POPOVER_WIDTH - 8,
  );
  const below = anchor.bottom + 8;
  const top = below + 320 > window.innerHeight ? Math.max(8, anchor.top - 328) : below;
  const style = mobile ? undefined : { top, left, width: POPOVER_WIDTH };

  const d = q.data;
  const isSaved = !!d?.saved || save.data !== undefined;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Tra từ ${word}`}
      style={style}
      className={`z-50 max-h-[60vh] overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-ink shadow-lift ${
        mobile ? 'fixed inset-x-0 bottom-0 rounded-b-none' : 'fixed'
      }`}
    >
      <div className="mb-2 flex items-start gap-2">
        <div className="flex-1">
          <p className="font-display text-2xl font-black">{d?.word ?? word}</p>
          {d?.ipa && <p className="font-ipa text-muted">{d.ipa}</p>}
        </div>
        {d && (
          <button
            type="button"
            className="btn-ghost press size-10 shrink-0 p-0"
            aria-label="Nghe phát âm"
            onClick={() => speak(d.word, d.audio)}
          >
            <Volume2 size={18} />
          </button>
        )}
        <button type="button" className="btn-ghost p-2" aria-label="Đóng" onClick={onClose}>
          <X size={18} />
        </button>
      </div>

      {q.isLoading && <Spinner />}
      {q.error && <p role="alert" className="error">Không tra được từ này. Thử lại sau.</p>}
      {d && (
        <>
          <p className="text-lg font-bold text-brand-700 dark:text-brand-300">
            {d.meaningVi || 'Chưa có nghĩa tiếng Việt'}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {d.definitions.slice(0, 3).map((x, k) => (
              <li key={k}>
                <i className="text-muted">{x.pos}</i> {x.definition}
              </li>
            ))}
          </ul>
          {d.sentenceVi && (
            <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">
              {d.sentenceVi}
            </p>
          )}
          <button
            type="button"
            className="btn-primary mt-3 w-full"
            disabled={isSaved || save.isPending}
            onClick={() => save.mutate()}
          >
            {isSaved ? (
              <>
                <Check size={18} /> Đã có trong sổ
              </>
            ) : (
              <>
                <Plus size={18} /> Lưu vào sổ
              </>
            )}
          </button>
          {save.error && <p role="alert" className="error mt-1 text-sm">{save.error.message}</p>}
        </>
      )}
    </div>
  );
}
