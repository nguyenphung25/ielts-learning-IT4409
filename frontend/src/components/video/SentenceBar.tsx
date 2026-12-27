import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Languages } from 'lucide-react';
import { translateSentence } from '../../api/videos.ts';
import type { Sentence } from '../../types/videos.ts';

/** Bỏ dấu câu đầu/cuối: "papers." → "papers", giữ nháy giữa từ: "don't" */
export const cleanWord = (t: string) => t.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '').replace(/^'+|'+$/g, '');

/** Bỏ dấu câu đầu/cuối của một cụm từ bôi đen, chuẩn hoá khoảng trắng */
export const cleanSelection = (raw: string) =>
  raw.replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '').trim();

export default function SentenceBar({ sentence, statuses, onWord, hidden, currentTime, tenseMap }: {
  sentence: Sentence;
  /** Từ đã lưu (chữ thường) → trạng thái học */
  statuses?: ReadonlyMap<string, string>;
  onWord: (word: string, rect: DOMRect) => void;
  /** Che câu (tab Chính tả) để không lộ đáp án */
  hidden?: boolean;
  /** Thời điểm trình phát (giây) để tô từ đang được đọc, khi câu có mốc thời gian từng từ */
  currentTime?: number;
  /** Vị trí từ trong câu → tên thì (Kính thì) */
  tenseMap?: Record<number, string>;
}) {
  // Giữ trạng thái bật khi chuyển câu: câu mới được dịch luôn
  const [showVi, setShowVi] = useState(false);
  const vi = useQuery({
    queryKey: ['translate', sentence.text],
    queryFn: async () => {
      const { text } = await translateSentence(sentence.text.slice(0, 1000));
      // Server trả rỗng khi dịch lỗi → báo lỗi để không cache kết quả rỗng
      if (!text) throw new Error('Không dịch được câu này');
      return text;
    },
    enabled: showVi && !hidden,
    staleTime: Infinity,
    retry: false,
  });

  const tokens = sentence.text.split(' ');
  const words = (sentence as Sentence & { words?: { w: string; s: number; e: number }[] }).words;
  let spoken = -1;
  // Chỉ tô khi số mốc thời gian khớp số từ, tránh tô lệch
  if (words?.length === tokens.length && currentTime !== undefined && currentTime <= sentence.end) {
    words.forEach((word, k) => {
      if (word.s <= currentTime) spoken = k;
    });
  }

  function handleMouseUp() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const text = cleanSelection(sel.toString());
    if (!text.includes(' ') || text.length > 160) return;
    onWord(text, sel.getRangeAt(0).getBoundingClientRect());
  }

  if (hidden) {
    return (
      <p className="card muted text-center text-lg">Câu đang phát được ẩn — nghe và gõ lại ở tab Chính tả.</p>
    );
  }
  return (
    <div className="card space-y-2 text-center">
      <p className="select-text text-xl leading-loose" aria-live="polite" onMouseUp={handleMouseUp}>
        {tokens.map((tok, k) => {
          const w = cleanWord(tok);
          if (!w) return <Fragment key={k}>{k > 0 && ' '}{tok}</Fragment>;
          return (
            <Fragment key={k}>
              {k > 0 && ' '}
              <span
                role="button"
                tabIndex={0}
                title={`Bấm để dịch “${w}”, hoặc kéo bôi đen nhiều từ`}
                className="word-token"
                data-status={statuses?.get(w.toLowerCase())}
                data-spoken={k === spoken ? 'true' : undefined}
                data-tense={tenseMap?.[k]}
                onClick={(e) => {
                  // Đang bôi đen cụm nhiều từ → để handleMouseUp xử lý dịch cả cụm
                  if (cleanSelection(window.getSelection()?.toString() ?? '').includes(' ')) return;
                  onWord(w, e.currentTarget.getBoundingClientRect());
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onWord(w, e.currentTarget.getBoundingClientRect());
                  }
                }}
              >
                {tok}
              </span>
            </Fragment>
          );
        })}
      </p>
      {showVi && (
        <p className={vi.error ? 'error text-sm' : 'muted'} lang="vi">
          {vi.data ?? (vi.error ? vi.error.message : 'Đang dịch…')}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <button
          type="button"
          aria-pressed={showVi}
          className="muted inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-bold hover:bg-surface-2"
          onClick={() => setShowVi((v) => !v)}
        >
          <Languages size={16} /> {showVi ? 'Ẩn bản dịch' : 'Dịch câu'}
        </button>
        <span className="muted text-xs">Bấm từ hoặc bôi đen cụm từ để dịch</span>
      </div>
    </div>
  );
}
