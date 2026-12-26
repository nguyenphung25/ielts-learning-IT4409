import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { cn } from '../lib/cn.ts';
import { CATEGORY_LABEL, GLOSSARY_LIST, type GlossaryCategory } from '../lib/glossary.ts';

// Bỏ dấu tiếng Việt để tìm được cả khi gõ không dấu
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

export default function Glossary() {
  const [query, setQuery] = useState('');
  const { hash } = useLocation();
  const target = hash.slice(1);
  const needle = fold(query.trim());
  const groups = (Object.keys(CATEGORY_LABEL) as GlossaryCategory[])
    .map((category) => ({
      category,
      ...CATEGORY_LABEL[category],
      entries: GLOSSARY_LIST.filter((e) =>
        e.category === category && fold(`${e.term} ${e.short} ${e.long ?? ''} ${e.example ?? ''}`).includes(needle)),
    }))
    .filter((group) => group.entries.length);

  useEffect(() => {
    if (!target) return;
    setQuery('');
    // Đợi một nhịp để khung trang cuộn về đầu xong rồi mới cuộn tới thuật ngữ
    const timer = window.setTimeout(() => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById(target)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [target]);

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <Emoji3D emoji="📚" size={56} />
        <div>
          <h1 className="text-3xl font-black tracking-tight">Giải thích thuật ngữ</h1>
          <p className="muted mt-1">Những khái niệm thường gặp khi học tiếng Anh trên nền tảng.</p>
        </div>
      </header>
      <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm thuật ngữ, ví dụ: FSRS, nói đuổi..." aria-label="Tìm thuật ngữ" />
      {!groups.length && <p role="status" className="muted">Không tìm thấy thuật ngữ phù hợp.</p>}
      {groups.map((group) => (
        <section key={group.category} className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Emoji3D emoji={group.emoji} size={28} /> {group.label}
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {group.entries.map((e) => (
              <div key={e.key} id={e.key} className={cn('card scroll-mt-24 transition-shadow', target === e.key && 'ring-2 ring-brand-500 shadow-lift!')}>
                <dt className="font-display text-base font-extrabold text-brand-700 dark:text-brand-300">{e.term}</dt>
                <dd className="mt-1 font-bold">{e.short}</dd>
                {e.long && <dd className="muted mt-2 text-sm">{e.long}</dd>}
                {e.example && <dd className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">Ví dụ: {e.example}</dd>}
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
