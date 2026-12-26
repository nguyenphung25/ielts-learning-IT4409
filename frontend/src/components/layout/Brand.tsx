import { Link } from 'react-router';

export default function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5" aria-label="IELTS Learn — Trang chủ">
      <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-xl shadow-md shadow-brand-500/30 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105" />
      {!compact && (
        <span className="font-display text-xl font-black tracking-tight whitespace-nowrap">
          IELTS <span className="text-brand-600 dark:text-brand-300">Learn</span>
        </span>
      )}
    </Link>
  );
}
