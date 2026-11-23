import { get, run } from '../db/index.ts';

const GT_URL = 'https://translate.googleapis.com/translate_a/single';

/** Dịch Anh → Việt qua Google Translate, có cache trong SQLite. Lỗi mạng trả về chuỗi rỗng để không làm gián đoạn popover. */
export async function translate(text: string): Promise<string> {
  const key = text.trim();
  if (!key) return '';

  const cached = get<{ result: string }>('SELECT result FROM translation_cache WHERE text = ?', key);
  if (cached) return cached.result;

  try {
    const url = `${GT_URL}?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(key)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return '';

    const data = (await res.json()) as [[string, string][]];
    const result = data[0].map((part) => part[0]).join('').trim();
    run('INSERT OR REPLACE INTO translation_cache (text, result) VALUES (?, ?)', key, result);
    return result;
  } catch {
    return '';
  }
}
