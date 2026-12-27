import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, Check, Network, Plus, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';
import { lookup, savePhrase, saveWord } from '../../api/words.ts';
import { posVi } from '../../lib/pos.ts';
import { speak } from '../../lib/speak.ts';
import type { Sentence } from '../../types/videos.ts';
import Spinner from '../ui/Spinner.tsx';

const POPOVER_WIDTH = 360;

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
  const isPhrase = /\s/.test(word.trim());

  const q = useQuery({
    queryKey: ['lookup', word.toLowerCase(), sentence.text],
    queryFn: () => lookup(word, sentence.text),
    staleTime: Infinity,
  });

  const save = useMutation({
    mutationFn: () => {
      const d = q.data!;
      return saveWord({
        word: d.word.trim().slice(0, 60),
        meaningVi: d.meaningVi?.slice(0, 300),
        ipa: d.ipa?.slice(0, 100),
        audio: d.audio,
        pos: d.definitions[0]?.pos?.slice(0, 30),
        definition: d.definitions[0]?.definition?.slice(0, 500),
        sentence: sentence.text.slice(0, 500),
        sentenceVi: d.sentenceVi?.slice(0, 500),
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

  const saveAsPhrase = useMutation({
    mutationFn: () => {
      const d = q.data;
      return savePhrase({
        phrase: (isPhrase ? word.trim() : sentence.text).slice(0, 300),
        meaningVi: (isPhrase ? d?.meaningVi : d?.sentenceVi)?.slice(0, 500) || undefined,
        sentence: sentence.text.slice(0, 500),
        videoId,
        videoTime: sentence.start,
      });
    },
    onSuccess: () => {
      toast.success(isPhrase ? 'Đã lưu cụm từ vào sổ mẫu câu!' : 'Đã lưu câu vào sổ mẫu câu!');
      qc.invalidateQueries({ queryKey: ['phrases'] });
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
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - POPOVER_WIDTH / 2), vw - POPOVER_WIDTH - 8);
  const spaceBelow = vh - anchor.bottom;
  const placeBelow = spaceBelow >= 340 || spaceBelow >= anchor.top;
  const style = mobile
    ? undefined
    : placeBelow
      ? { top: Math.min(vh - 120, anchor.bottom + 8), left, width: POPOVER_WIDTH, maxHeight: Math.max(220, spaceBelow - 16) }
      : { bottom: Math.max(8, vh - anchor.top + 8), left, width: POPOVER_WIDTH, maxHeight: Math.max(220, anchor.top - 16) };

  const d = q.data;
  const isSaved = !!d?.saved || save.data !== undefined;
  const phraseSaved = saveAsPhrase.data !== undefined;

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={`Dịch ${word}`}
      style={style}
      className={`z-50 overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-ink shadow-lift ${
        mobile ? 'fixed inset-x-0 bottom-0 max-h-[65vh] rounded-b-none' : 'fixed'
      }`}
    >
      <div className="mb-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {isPhrase && <span className="text-[11px] font-bold uppercase tracking-wide text-brand-600 dark:text-brand-300">Cụm từ đã chọn</span>}
          <p className={`font-display font-black leading-snug ${isPhrase ? 'text-lg' : 'text-2xl'}`}>
            {isPhrase ? word.trim() : (d?.word ?? word)}
          </p>
        </div>
        <button type="button" className="btn-ghost size-9 shrink-0 p-0" aria-label="Đóng" onClick={onClose}>
          <X size={18} />
        </button>
      </div>

      {/* Cách đọc: phiên âm IPA + nút phát âm giọng Anh (UK) & Mỹ (US) */}
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 text-xs font-bold text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 dark:hover:bg-brand-900/50 dark:hover:text-brand-300"
          aria-label="Nghe phát âm giọng Mỹ (US)"
          onClick={() => speak(isPhrase ? word.trim() : (d?.word ?? word), isPhrase ? undefined : (d?.audioUs ?? d?.audio), 0.92, 'us')}
        >
          <Volume2 size={14} />
          <span>US</span>
          {(d?.ipaUs || d?.ipa) && <span className="font-ipa font-normal text-muted">{d.ipaUs || d.ipa}</span>}
        </button>
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 text-xs font-bold text-ink transition-colors hover:bg-brand-100 hover:text-brand-700 dark:hover:bg-brand-900/50 dark:hover:text-brand-300"
          aria-label="Nghe phát âm giọng Anh (UK)"
          onClick={() => speak(isPhrase ? word.trim() : (d?.word ?? word), isPhrase ? undefined : d?.audioUk, 0.92, 'uk')}
        >
          <Volume2 size={14} />
          <span>UK</span>
          {d?.ipaUk && d.ipaUk !== (d.ipaUs || d.ipa) && <span className="font-ipa font-normal text-muted">{d.ipaUk}</span>}
        </button>
      </div>

      {q.isLoading && <Spinner />}
      {q.error && <p role="alert" className="error text-sm">Không dịch được đoạn này. Thử lại sau.</p>}
      {d && (
        <>
          <p className="text-lg font-bold text-brand-700 dark:text-brand-300" lang="vi">
            {d.meaningVi || 'Chưa có nghĩa tiếng Việt'}
          </p>
          {d.definitionVi && (
            <p className="mt-1 text-sm text-ink/90" lang="vi">{d.definitionVi}</p>
          )}
          {d.definitions.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {d.definitions.slice(0, 3).map((x, k) => (
                <li key={k}>
                  <i className="font-semibold text-muted">{posVi(x.pos)}</i> · {x.definition}
                </li>
              ))}
            </ul>
          )}
          {d.sentenceVi && (
            <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted" lang="vi">
              {d.sentenceVi}
            </p>
          )}

          {isPhrase ? (
            <button
              type="button"
              className="btn-primary mt-3 w-full"
              disabled={phraseSaved || saveAsPhrase.isPending}
              onClick={() => saveAsPhrase.mutate()}
            >
              {phraseSaved ? (
                <>
                  <Check size={18} /> Đã lưu mẫu câu
                </>
              ) : (
                <>
                  <BookmarkPlus size={18} /> Lưu vào sổ mẫu câu
                </>
              )}
            </button>
          ) : (
            <>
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
                    <Plus size={18} /> Lưu vào sổ từ
                  </>
                )}
              </button>
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                <button
                  type="button"
                  className="btn-ghost h-8 px-2.5 text-xs font-bold"
                  disabled={phraseSaved || saveAsPhrase.isPending}
                  onClick={() => saveAsPhrase.mutate()}
                >
                  {phraseSaved ? <Check size={14} /> : <BookmarkPlus size={14} />}
                  {phraseSaved ? 'Đã lưu câu' : 'Lưu câu làm mẫu'}
                </button>
                <Link
                  to={`/profile/${encodeURIComponent(d.word.toLowerCase())}`}
                  onClick={onClose}
                  className="btn-ghost h-8 px-2.5 text-xs font-bold"
                >
                  <Network size={14} className="text-sky-500" /> Hồ sơ từ
                </Link>
              </div>
            </>
          )}
          {(save.error || saveAsPhrase.error) && (
            <p role="alert" className="error mt-1 text-sm">{(save.error ?? saveAsPhrase.error)!.message}</p>
          )}
        </>
      )}
    </div>,
    document.body,
  );
}
