import { Volume2 } from 'lucide-react';
import { cn } from '../../lib/cn.ts';
import { speak } from '../../lib/speak.ts';
import type { TenseStats, VerbForm } from '../../types/tenses.ts';
import { FORM_META, tenseColor } from './meta.ts';

export function SpeakButton({ text, className }: { text: string; className?: string }) {
  return (
    <button type="button" onClick={() => speak(text)} aria-label={`Nghe: ${text}`} title="Nghe"
      className={cn('shrink-0 rounded-lg p-1.5 text-brand-600 hover:bg-surface-3 dark:text-brand-300', className)}>
      <Volume2 className="h-4 w-4" />
    </button>
  );
}

export function FormChip({ form, label }: { form: VerbForm; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-ink">
      <span className="h-2 w-2 rounded-full" style={{ background: tenseColor(form) }} />
      {label ?? FORM_META[form].label}
    </span>
  );
}

export function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-surface-3', className)}>
      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export const percent = (v: number | null) => (v == null ? '—' : `${v}%`);

/** Ba chỉ số của một bài / tổng thể */
export function StatTriple({ stats }: { stats: TenseStats }) {
  return (
    <div className="grid grid-cols-3 gap-2 text-[11px]">
      {([['Hiểu', stats.understand], ['Dùng', stats.use], ['Nắm vững', stats.mastery]] as const).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <p className="flex justify-between gap-1 font-semibold text-muted">
            <span>{label}</span>
            <span className="text-ink">{percent(value)}</span>
          </p>
          <Bar value={value ?? 0} className="mt-1" />
        </div>
      ))}
    </div>
  );
}
