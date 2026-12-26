import { Outlet } from 'react-router';
import Sidebar from './Sidebar.tsx';
import BottomNav from './BottomNav.tsx';
import Brand from './Brand.tsx';
import ThemeToggle from './ThemeToggle.tsx';

export default function AppShell() {
  return (
    <div className="min-h-dvh md:pl-60">
      <Sidebar />
      {/* mr-14 chừa chỗ cho nút trình đơn của BottomNav */}
      <header className="flex items-center justify-between px-4 pt-3 md:hidden">
        <Brand />
        <ThemeToggle className="mr-14 px-3" />
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:p-8 lg:p-10"><Outlet /></main>
      <BottomNav />
    </div>
  );
}
