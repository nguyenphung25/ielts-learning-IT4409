import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme.ts';

const OPTIONS = {
  light: { label: 'Sáng', icon: Sun, next: 'dark' },
  dark: { label: 'Tối', icon: Moon, next: 'system' },
  system: { label: 'Theo hệ thống', icon: Monitor, next: 'light' },
} as const;

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { label, icon: Icon, next } = OPTIONS[theme];
  const hint = `Giao diện: ${label}. Bấm để chuyển sang ${OPTIONS[next].label.toLowerCase()}`;
  return (
    <button type="button" aria-label={hint} title={hint} onClick={() => setTheme(next)}
      className="grid size-10 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink active:scale-95">
      <Icon size={20} />
    </button>
  );
}
