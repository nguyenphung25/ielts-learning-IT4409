import { BookOpen, Compass, Dumbbell, Home, Layers, RotateCcw, Shield } from 'lucide-react';

export const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, mobile: true },
  { to: '/explore', label: 'Khám phá', icon: Compass, mobile: true },
  { to: '/notebook', label: 'Sổ từ', icon: BookOpen, mobile: true },
  { to: '/review', label: 'Ôn tập', icon: RotateCcw, mobile: true },
  { to: '/practice', label: 'Luyện tập', icon: Dumbbell, mobile: false },
  { to: '/topics', label: 'Chủ đề', icon: Layers, mobile: true },
];
export const ADMIN_NAV = { to: '/admin', label: 'Quản trị', icon: Shield };
