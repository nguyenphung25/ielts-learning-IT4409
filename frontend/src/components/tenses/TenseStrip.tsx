import { Link } from 'react-router';
import type { VerbForm } from '../../types/tenses.ts';
import { FORM_META, FORM_ORDER, tenseColor } from './meta.ts';

/** Chú thích màu dưới phụ đề khi bật Kính thì; chỉ liệt kê các thì có trong video */
export function TenseStrip({ forms }: { forms: Set<VerbForm> }) {
  const shown = FORM_ORDER.filter((f) => forms.has(f));
  return (
    <div
      className="scrollbar-thin flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold whitespace-nowrap"
      aria-label="Chú thích màu theo thì"
    >
      {!shown.length && <p className="muted">Không tìm thấy động từ chia thì trong phụ đề này.</p>}
      {shown.map((f) => {
        const { label, lesson, why } = FORM_META[f];
        const chip = (
          <>
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tenseColor(f) }} />
            {label}
          </>
        );
        const className = 'inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-ink';
        return lesson ? (
          <Link key={f} to={`/tenses/${lesson}`} title={why} className={`${className} hover:bg-surface-3`}>{chip}</Link>
        ) : (
          <span key={f} title={why} className={className}>{chip}</span>
        );
      })}
    </div>
  );
}
