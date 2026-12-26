import type { DiffToken } from '../../lib/diff.ts';

const colors = {
  correct: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  wrong: 'bg-red-100 text-red-800 underline decoration-wavy dark:bg-red-950 dark:text-red-300',
  missing: 'bg-surface-2 text-muted line-through',
};

export default function DiffView({ tokens }: { tokens: DiffToken[] }) {
  return (
    <p className="flex flex-wrap gap-1" aria-label="Kết quả từng từ">
      {tokens.map((token, index) => {
        const status = token.state === 'wrong' ? `Sai, bạn dùng ${token.got}` : token.state === 'missing' ? 'Thiếu' : 'Đúng';
        return (
          <span key={index} className={`rounded-lg px-1.5 py-0.5 font-semibold ${colors[token.state]}`} title={status}>
            <span lang="en">{token.word}</span>
            <span className="sr-only"> ({status})</span>
          </span>
        );
      })}
    </p>
  );
}
