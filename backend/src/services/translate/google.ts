// Endpoint miễn phí "gtx" của Google Dịch, không cần API key.
const BASE = 'https://translate.googleapis.com/translate_a/single';
const CHUNK_CHARS = 4000;

export async function googleTranslate(text: string): Promise<string> {
  const params = 'client=gtx&sl=en&tl=vi&dt=t';
  const q = encodeURIComponent(text);
  const signal = AbortSignal.timeout(8000);
  // Văn bản dài → POST để tránh URL quá dài
  const res = q.length > 1800
    ? await fetch(`${BASE}?${params}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `q=${q}`,
      signal,
    })
    : await fetch(`${BASE}?${params}&q=${q}`, { signal });
  if (!res.ok) throw new Error(`Google Dịch HTTP ${res.status}`);
  const data = (await res.json()) as [[string, string][]];
  return data[0].map((part) => part[0]).join('').trim().normalize('NFC');
}

/** Dịch nhiều đoạn một lần: nối bằng "\n" rồi tách lại; số dòng không khớp thì dịch lẻ từng đoạn. */
export async function googleTranslateBatch(texts: string[]): Promise<string[]> {
  const chunks: string[][] = [];
  let size = 0;
  for (const text of texts) {
    const last = chunks.at(-1);
    // Đoạn đã có xuống dòng thì không ghép được
    if (last && !text.includes('\n') && !last[0].includes('\n') && size + text.length < CHUNK_CHARS) {
      last.push(text);
      size += text.length + 1;
    } else {
      chunks.push([text]);
      size = text.length + 1;
    }
  }

  const out: string[] = [];
  for (const chunk of chunks) {
    const joined = await googleTranslate(chunk.join('\n'));
    const lines = chunk.length === 1 ? [joined] : joined.split('\n').map((line) => line.trim());
    if (lines.length === chunk.length) out.push(...lines);
    else for (const text of chunk) out.push(await googleTranslate(text));
  }
  return out;
}
