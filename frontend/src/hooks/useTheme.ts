import { useEffect, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';

const KEY = 'theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Trình duyệt chặn localStorage: dùng theo hệ thống
  }
  return 'system';
}

let current = read();

function apply() {
  document.documentElement.classList.toggle('dark', current === 'dark' || (current === 'system' && media.matches));
}

function update(theme: Theme) {
  current = theme;
  apply();
  listeners.forEach((listener) => listener());
}

function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Không lưu được thì chỉ áp dụng cho phiên hiện tại
  }
  update(theme);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    // Đồng bộ khi hệ điều hành đổi giao diện hoặc người dùng đổi ở thẻ khác
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) update(read()); };
    apply();
    media.addEventListener('change', apply);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', apply);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return { theme, setTheme };
}
