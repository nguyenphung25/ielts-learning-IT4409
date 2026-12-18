import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router';
import { NAV } from './nav.ts';
import { AccountMenu } from './Sidebar.tsx';
import Modal from '../ui/Modal.tsx';

export default function BottomNav() {
  const [open, setOpen] = useState(false);
  const { key } = useLocation();
  useEffect(() => setOpen(false), [key]);
  return (
    <div className="md:hidden">
      <nav aria-label="Điều hướng di động" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-700 dark:bg-slate-900">
        {NAV.filter((item) => item.mobile).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-3 text-xs font-bold ${isActive
              ? 'text-indigo-700 dark:text-indigo-300' : 'muted'}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
      <button type="button" onClick={() => setOpen(true)} aria-label="Mở trình đơn" className="btn-ghost absolute top-3 right-4 px-3">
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
