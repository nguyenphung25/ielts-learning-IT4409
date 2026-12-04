import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Volume2, X } from 'lucide-react';
import { lookup } from '../../api/words.ts';
import { speak } from '../../lib/speak.ts';
import type { Sentence } from '../../types/videos.ts';
import Spinner from '../ui/Spinner.tsx';

const POPOVER_WIDTH = 340;

export default function WordPopover({
  word,
  sentence,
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

  const q = useQuery({
    queryKey: ['lookup', word.toLowerCase(), sentence.text],
    queryFn: () => lookup(word, sentence.text),
    staleTime: Infinity,
  });

  const left = Math.min(
    Math.max(8, anchor.left + anchor.width / 2 - POPOVER_WIDTH / 2),
    window.innerWidth - POPOVER_WIDTH - 8,
  );
  const below = anchor.bottom + 8;
  const top = below + 320 > window.innerHeight ? Math.max(8, anchor.top - 328) : below;

  const d = q.data;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Tra từ ${word}`}
      style={{ top, left, width: POPOVER_WIDTH }}
      className="card fixed z-50 max-h-[60vh] overflow-y-auto shadow-xl"
    >
      <div className="mb-2 flex items-start gap-2">
        <div className="flex-1">
          <p className="text-xl font-bold">{d?.word ?? word}</p>
          {d?.ipa && <p className="font-mono text-slate-500">{d.ipa}</p>}
        </div>
        {d && (
          <button
            type="button"
            className="btn-ghost p-2"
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
      {q.error && <p className="text-red-600">Không tra được từ này. Thử lại sau.</p>}
      {d && (
        <>
          <p className="text-lg text-indigo-700 dark:text-indigo-300">
            {d.meaningVi || 'Chưa có nghĩa tiếng Việt'}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {d.definitions.slice(0, 3).map((x, k) => (
              <li key={k}>
                <i className="text-slate-500">{x.pos}</i> {x.definition}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
