import { BookA, BookMarked, Compass, Layers, LayoutDashboard, Shapes, ShieldCheck, Target, Timer, type LucideIcon } from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  mobile: boolean;
  group?: string;
  /** Đường dẫn khác cũng tính là đang ở mục này */
  also?: string[];
}

export const NAV: NavItem[] = [
  { to: '/', label: 'Trang chủ', icon: LayoutDashboard, mobile: true, group: 'Hằng ngày' },
  { to: '/review', label: 'Ôn tập', icon: Layers, mobile: true, group: 'Hằng ngày' },
  { to: '/explore', label: 'Khám phá', icon: Compass, mobile: true, group: 'Nghe & xem', also: ['/watch'] },
  { to: '/notebook', label: 'Sổ từ', icon: BookMarked, mobile: true, group: 'Từ vựng & luyện tập' },
  { to: '/topics', label: 'Chủ đề', icon: Shapes, mobile: true, group: 'Từ vựng & luyện tập' },
  { to: '/practice', label: 'Luyện tập', icon: Target, mobile: false, group: 'Từ vựng & luyện tập' },
  { to: '/fluency', label: 'Nói 4/3/2', icon: Timer, mobile: false, group: 'Nói' },
  { to: '/glossary', label: 'Thuật ngữ', icon: BookA, mobile: false, group: 'Khác' },
];
export const ADMIN_NAV = { to: '/admin', label: 'Quản trị', icon: ShieldCheck };
