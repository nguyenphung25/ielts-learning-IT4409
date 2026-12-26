import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router';
import { NAV } from './nav.ts';
import { AccountMenu } from './Sidebar.tsx';
import Modal from '../ui/Modal.tsx';

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const { key } = useLocation();
  useEffect(() => setOpen(false), [key]);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setOpen(true)} aria-label="Mở trình đơn"
        className="grid size-10 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink active:scale-95">
        <Menu size={20} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Trình đơn">
        {NAV.filter((item) => !item.mobile).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="btn-ghost mb-3 w-full"><Icon size={18} /> {label}</Link>
        ))}
        <AccountMenu />
      </Modal>
    </div>
  );
}

export default function BottomNav() {
  return (
    <nav aria-label="Điều hướng di động" className="glass fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden">
      {NAV.filter((item) => item.mobile).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'}
          className={({ isActive }) => `flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-semibold ${isActive
            ? 'text-brand-600 dark:text-brand-300' : 'text-muted'}`}>
          {({ isActive }) => (
            <>
              <span className={`grid h-7 w-14 place-items-center rounded-full transition-colors ${isActive ? 'bg-brand-500/15' : ''}`}>
                <Icon size={20} />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
