import type { Sentence } from '../../types/videos.ts';

/** Bỏ dấu câu đầu/cuối: "papers." → "papers", giữ nháy giữa từ: "don't" */
export const cleanWord = (t: string) => t.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '').replace(/^'+|'+$/g, '');

export default function SentenceBar({ sentence, onWord, hidden }: {
  sentence: Sentence;
  onWord: (word: string, rect: DOMRect) => void;
  /** Che câu (tab Chính tả) để không lộ đáp án */
  hidden?: boolean;
}) {
  if (hidden) {
    return (
      <p className="card muted text-center text-lg">Câu đang phát được ẩn — nghe và gõ lại ở bảng bên dưới.</p>
    );
  }
  return (
    <p className="card text-center text-xl leading-loose" aria-live="polite">
      {sentence.text.split(' ').map((tok, k) => {
        const w = cleanWord(tok);
        if (!w) return <span key={k}>{tok} </span>;
        return (
          <span key={k}>
            <button
              type="button"
              title={`Tra từ “${w}”`}
              className="rounded px-0.5 hover:bg-yellow-200 focus-visible:bg-yellow-200 dark:hover:bg-yellow-700 dark:focus-visible:bg-yellow-700"
              onClick={(e) => onWord(w, e.currentTarget.getBoundingClientRect())}
            >
              {tok}
            </button>{' '}
          </span>
        );
      })}
    </p>
  );
}
