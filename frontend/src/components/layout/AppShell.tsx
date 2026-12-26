import { Suspense, useCallback, useEffect, useState } from 'react';
import { Flame, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigationType } from 'react-router';
import { cn } from '../../lib/cn.ts';
import Spinner from '../ui/Spinner.tsx';
import QuickLookup from '../word/QuickLookup.tsx';
import { WarmupButton } from '../warmup/WarmupModal.tsx';
import Sidebar from './Sidebar.tsx';
import BottomNav, { MobileMenu } from './BottomNav.tsx';
import Brand from './Brand.tsx';
import ThemeToggle from './ThemeToggle.tsx';
import { useHomeSummary } from './useHomeSummary.ts';

const COLLAPSED_KEY = 'sidebar-collapsed';

function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = useCallback(() => setCollapsed((value) => !value), []);
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // Không lưu được thì chỉ nhớ trong phiên này
    }
  }, [collapsed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b') return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);
  return [collapsed, toggle] as const;
}

function StreakChip() {
  const home = useHomeSummary();
  if (!home) return null;
  const { streak, xpToday, dailyGoal, level, current, needed } = home;
  const active = xpToday > 0;
  const hint = `Chuỗi ${streak} ngày học${active ? '' : ' — hôm nay chưa học'} · Hôm nay ${xpToday}/${dailyGoal} XP · Cấp ${level}: ${current}/${needed} XP`;
  return (
    <Link to="/" title={hint} aria-label={hint} className="flex items-center gap-3 rounded-xl px-2.5 py-1.5 transition hover:bg-surface-2">
      <span className={cn('flex items-center gap-1 font-display text-sm font-extrabold', active ? 'text-orange-500' : 'text-muted')}>
        <Flame className={cn('size-5 origin-bottom', active && 'animate-flicker fill-orange-400')} />
        {streak}
      </span>
      <span className="hidden w-28 sm:block">
        <span className="mb-1 flex justify-between gap-2 text-[11px] leading-none font-semibold text-muted">
          <span>Cấp {level}</span>
          <span>{current}/{needed} XP</span>
        </span>
        <span className="block h-1.5 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (100 * current) / (needed || 1))}%` }} />
        </span>
      </span>
    </Link>
  );
}

export default function AppShell() {
  const [collapsed, toggleSidebar] = useSidebarCollapsed();
  const [lookupOpen, setLookupOpen] = useState(false);
  const openLookup = useCallback(() => setLookupOpen(true), []);
  const closeLookup = useCallback(() => setLookupOpen(false), []);
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const toggleLabel = `${collapsed ? 'Mở rộng' : 'Thu gọn'} thanh bên (Ctrl B)`;
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  useEffect(() => {
    setLookupOpen(false);
    // Back/Forward (POP) để trình duyệt giữ vị trí cuộn cũ
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:shadow">
        Bỏ qua tới nội dung chính
      </a>
      <Sidebar collapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-20 border-b border-line">
          <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-1 px-4 sm:gap-1.5 sm:px-6">
            <div className="lg:hidden"><Brand compact /></div>
            <button type="button" onClick={toggleSidebar} aria-expanded={!collapsed} aria-controls="sidebar"
              aria-label={toggleLabel} title={toggleLabel}
              className="-ml-2 hidden size-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink active:scale-95 lg:inline-flex">
              <ToggleIcon className="size-5" />
            </button>
            <div className="flex-1" />
            <button type="button" onClick={openLookup} aria-label="Tra nhanh (phím /)" title="Tra nhanh (phím /)"
              className="inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-medium text-muted transition hover:text-ink active:scale-95 sm:border sm:border-line sm:bg-surface-2/60 sm:px-3 sm:hover:border-brand-300">
              <Search className="size-4" />
              <span className="hidden sm:inline">Tra nhanh</span>
              <kbd className="hidden h-5 min-w-5 items-center justify-center rounded-md border border-line bg-surface-2 px-1 font-sans text-[11px] font-semibold sm:inline-flex">/</kbd>
            </button>
            <WarmupButton />
            <StreakChip />
            <ThemeToggle />
            <MobileMenu />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pb-12">
          {/* Đổi mục chính thì chạy lại hiệu ứng chuyển trang */}
          <div key={pathname.split('/')[1]} className="animate-page">
            <Suspense fallback={<Spinner />}><Outlet /></Suspense>
          </div>
        </main>
      </div>
      <BottomNav />
      <QuickLookup open={lookupOpen} onOpen={openLookup} onClose={closeLookup} />
    </div>
  );
}
