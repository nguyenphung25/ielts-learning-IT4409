import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export default function Modal({ open, onClose, title, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (open) dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
      onKeyDown={(e) => e.stopPropagation()}
      className="card m-auto w-[min(92vw,30rem)] text-inherit backdrop:bg-slate-950/40"
    >
      <header className="mb-4 flex items-center justify-between gap-2">
        <h2 id={id} className="text-xl font-bold">{title}</h2>
        <button type="button" className="btn-ghost" onClick={onClose} aria-label="Đóng"><X size={18} /></button>
      </header>
      {children}
    </dialog>
  );
}
