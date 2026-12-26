import { BookA, BookMarked, Compass, Gauge, Hourglass, Layers, LayoutDashboard, Library, Mic, Settings, Shapes, ShieldCheck, Target, Timer, TrendingUp, type LucideIcon } from 'lucide-react';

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
  { to: '/explore', label: 'Khám phá', icon: Compass, mobile: true, group: 'Nghe & xem', also: ['/watch', '/channel'] },
  { to: '/library', label: 'Thư viện', icon: Library, mobile: false, group: 'Nghe & xem' },
  { to: '/notebook', label: 'Sổ từ', icon: BookMarked, mobile: true, group: 'Từ vựng & luyện tập' },
  { to: '/topics', label: 'Chủ đề', icon: Shapes, mobile: true, group: 'Từ vựng & luyện tập' },
  { to: '/practice', label: 'Luyện tập', icon: Target, mobile: false, group: 'Từ vựng & luyện tập' },
  { to: '/placement', label: 'Ước lượng vốn từ', icon: Gauge, mobile: false, group: 'Từ vựng & luyện tập' },
  { to: '/tenses', label: 'Thì động từ', icon: Hourglass, mobile: false, group: 'Từ vựng & luyện tập' },
  { to: '/fluency', label: 'Nói 4/3/2', icon: Timer, mobile: false, group: 'Nói' },
  { to: '/speaking', label: 'Luyện nói lại', icon: Mic, mobile: false, group: 'Nói' },
  { to: '/progress', label: 'Tiến độ', icon: TrendingUp, mobile: false, group: 'Của bạn' },
  { to: '/glossary', label: 'Thuật ngữ', icon: BookA, mobile: false, group: 'Khác' },
  { to: '/settings', label: 'Cài đặt', icon: Settings, mobile: false, group: 'Khác' },
];
export const ADMIN_NAV = { to: '/admin', label: 'Quản trị', icon: ShieldCheck };
