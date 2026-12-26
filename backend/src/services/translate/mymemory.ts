/**
 * MyMemory: API dịch miễn phí (~5.000 ký tự/ngày/IP), chỉ dùng dự phòng khi Google bị chặn.
 */
const MAX_BYTES = 480;

interface MyMemoryResponse {
  responseData?: { translatedText?: string };
  responseStatus?: number | string;
  quotaFinished?: boolean;
}

/** Chia đoạn dài thành các phần ≤ 480 byte theo ranh giới từ. */
export function splitText(text: string): string[] {
  if (Buffer.byteLength(text) <= MAX_BYTES) return [text];
  const parts: string[] = [];
  let current = '';
  for (const piece of text.split(/\s+/)) {
    const next = current ? `${current} ${piece}` : piece;
    if (Buffer.byteLength(next) > MAX_BYTES && current) {
      parts.push(current);
      current = piece;
    } else current = next;
  }
  if (current) parts.push(current);
  return parts;
}

export async function mymemoryTranslate(text: string): Promise<string> {
  const out: string[] = [];
  for (const chunk of splitText(text)) {
    const query = new URLSearchParams({ q: chunk, langpair: 'en|vi' });
    const res = await fetch(`https://api.mymemory.translated.net/get?${query}`, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
    const data = (await res.json()) as MyMemoryResponse;
    const translated = data.responseData?.translatedText;
    if (data.quotaFinished || Number(data.responseStatus) !== 200 || !translated) {
      throw new Error(`MyMemory lỗi (status ${data.responseStatus})`);
    }
    out.push(translated.trim());
  }
  return out.join(' ').normalize('NFC');
}
