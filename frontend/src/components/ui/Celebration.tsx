import { useEffect, type ReactNode } from 'react';
import confetti from 'canvas-confetti';
import { cn } from '../../lib/cn.ts';
import { Emoji3D } from './Emoji3D.tsx';

/** Màu pháo giấy theo bảng màu “Mực ngọc” */
const CONFETTI_COLORS = ['#4bb3a5', '#227f77', '#f09455', '#e7c351', '#7ec68e', '#fffdf7'];

/** Bắn pháo giấy một lần; tự bỏ qua khi người dùng bật "giảm chuyển động". */
export function fireConfetti(options?: confetti.Options) {
  void confetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.6 },
    colors: CONFETTI_COLORS,
    disableForReducedMotion: true,
    ...options,
  });
}

interface Props {
  emoji?: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Bắn pháo giấy khi xuất hiện (mặc định có) */
  confetti?: boolean;
}

/** Khoảnh khắc hoàn thành: vật thể 3D bật lên một lần, vài ngôi sao và pháo giấy. */
export function Celebration({ emoji = '🏆', title, description, children, className, confetti: burst = true }: Props) {
  useEffect(() => {
    if (!burst) return;
    // Hoãn một nhịp để StrictMode (chạy effect hai lần) không bắn đúp
    const timer = setTimeout(() => fireConfetti(), 0);
    return () => clearTimeout(timer);
  }, [burst]);

  return (
    <div className={cn('flex flex-col items-center px-4 py-8 text-center', className)} role="status">
      <div className="relative isolate mb-4">
        <div aria-hidden="true" className="blob absolute inset-0 -z-10 scale-[2.3] text-amber-300/45 dark:text-amber-400/25" />
        <Emoji3D emoji={emoji} size={128} className="animate-bounce-in drop-shadow-[0_18px_20px_rgb(28_27_26/0.25)]" />
        <Emoji3D emoji="✨" size={40} className="absolute -right-7 -top-1 animate-pop [animation-delay:250ms]" />
        <Emoji3D emoji="⭐" size={30} className="absolute -left-6 bottom-3 animate-pop [animation-delay:420ms]" />
      </div>
      <h2 className="text-2xl font-black text-balance text-ink">{title}</h2>
      {description && <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
