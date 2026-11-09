import type { DiffToken } from '../../lib/diff.ts';

const colors = {
  correct: 'bg-green-50 text-green-800',
  wrong: 'bg-red-50 text-red-800 underline decoration-wavy',
  missing: 'bg-slate-100 text-slate-600 line-through',
};

export default function DiffView({ tokens }: { tokens: DiffToken[] }) {
  return (
    <p className="flex flex-wrap gap-1" aria-label="Kết quả từng từ">
      {tokens.map((token, index) => {
        const status = token.state === 'wrong' ? `Sai, bạn dùng ${token.got}` : token.state === 'missing' ? 'Thiếu' : 'Đúng';
        return (
          <span key={index} className={`rounded px-1 ${colors[token.state]}`} title={status}>
            <span lang="en">{token.word}</span>
            <span className="sr-only"> ({status})</span>
          </span>
        );
      })}
    </p>
  );
}
