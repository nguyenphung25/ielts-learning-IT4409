import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme.ts';

const OPTIONS = {
  light: { label: 'Sáng', icon: Sun, next: 'dark' },
  dark: { label: 'Tối', icon: Moon, next: 'system' },
  system: { label: 'Theo hệ thống', icon: Monitor, next: 'light' },
} as const;

export default function ThemeToggle({ className = '', showLabel = false }: { className?: string; showLabel?: boolean }) {
  const { theme, setTheme } = useTheme();
  const { label, icon: Icon, next } = OPTIONS[theme];
  const hint = `Giao diện: ${label}. Bấm để chuyển sang ${OPTIONS[next].label.toLowerCase()}`;
  return (
    <button type="button" className={`btn-ghost ${className}`} aria-label={hint} title={hint} onClick={() => setTheme(next)}>
      <Icon size={18} />{showLabel && label}
    </button>
  );
}
