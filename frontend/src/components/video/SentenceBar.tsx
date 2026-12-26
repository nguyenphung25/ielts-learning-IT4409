import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Languages } from 'lucide-react';
import { translateSentence } from '../../api/videos.ts';
import type { Sentence } from '../../types/videos.ts';

/** Bỏ dấu câu đầu/cuối: "papers." → "papers", giữ nháy giữa từ: "don't" */
export const cleanWord = (t: string) => t.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '').replace(/^'+|'+$/g, '');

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

  if (hidden) {
    return (
      <p className="card muted text-center text-lg">Câu đang phát được ẩn — nghe và gõ lại ở tab Chính tả.</p>
    );
  }
  return (
    <div className="card space-y-2 text-center">
      <p className="text-xl leading-loose" aria-live="polite">
        {tokens.map((tok, k) => {
          const w = cleanWord(tok);
          if (!w) return <span key={k}>{tok} </span>;
          return (
            <span key={k}>
              <button
                type="button"
                title={`Tra từ “${w}”`}
                className="word-token"
                data-status={statuses?.get(w.toLowerCase())}
                data-spoken={k === spoken || undefined}
                data-tense={tenseMap?.[k]}
                onClick={(e) => onWord(w, e.currentTarget.getBoundingClientRect())}
              >
                {tok}
              </button>{' '}
            </span>
          );
        })}
      </p>
      {showVi && (
        <p className={vi.error ? 'error text-sm' : 'muted'} lang="vi">
          {vi.data ?? (vi.error ? vi.error.message : 'Đang dịch…')}
        </p>
      )}
      <button
        type="button"
        aria-pressed={showVi}
        className="muted inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-bold hover:bg-surface-2"
        onClick={() => setShowVi((v) => !v)}
      >
        <Languages size={16} /> {showVi ? 'Ẩn bản dịch' : 'Dịch câu'}
      </button>
    </div>
  );
}
