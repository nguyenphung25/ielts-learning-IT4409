import type { ReactNode } from 'react';

export default function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {hint && <p className="text-slate-500">{hint}</p>}
      {action}
    </div>
  );
}
