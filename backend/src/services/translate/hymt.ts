/**
 * Tencent Hunyuan Hy-MT (HY-MT1.5 / Hy-MT2) qua endpoint tương thích OpenAI (Ollama, llama.cpp, vLLM).
 * Prompt theo đúng mẫu trên model card (không có system prompt).
 */
export type PromptStyle = 'hymt2' | 'hymt15';

export interface HymtConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  promptStyle: PromptStyle;
}

export function isHymtConfigured(cfg: HymtConfig) {
  return Boolean(cfg.baseUrl && cfg.model);
}

export function buildPrompt(text: string, style: PromptStyle): string {
  return style === 'hymt15'
    ? `Translate the following segment into Vietnamese, without additional explanation.\n\n${text}`
    : `Translate the following text into Vietnamese. Note that you should only output the translated result without any additional explanation:\n\n${text}`;
}

export function cleanOutput(raw: string): string {
  let out = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  out = out.replace(/^<target>|<\/target>$/g, '').trim();
  out = out.replace(/^\[?(Translation|Bản dịch)\]?\s*[:：]\s*/i, '').trim();
  if (/^["“].*["”]$/s.test(out)) out = out.slice(1, -1).trim();
  return out.normalize('NFC');
}

export async function hymtTranslate(text: string, cfg: HymtConfig, timeoutMs = 20_000): Promise<string> {
  if (!isHymtConfigured(cfg)) throw new Error('Hy-MT chưa được cấu hình');
  const res = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: cfg.model,
      messages: [{ role: 'user', content: buildPrompt(text, cfg.promptStyle) }],
      // Tham số khuyến nghị trên model card
      temperature: 0.7,
      top_p: 0.6,
      top_k: 20,
      repetition_penalty: 1.05,
      max_tokens: Math.min(2048, 64 + text.length * 3),
      stream: false,
    }),
    // Không theo chuyển hướng: khoá API chỉ gửi đúng địa chỉ admin đã nhập
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Hy-MT HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const result = cleanOutput(data.choices?.[0]?.message?.content ?? '');
  if (!result) throw new Error('Hy-MT trả về rỗng');
  return result;
}

export interface HymtHealth {
  ok: boolean;
  message: string;
  latencyMs?: number;
  sample?: string;
}

export async function hymtHealth(cfg: HymtConfig): Promise<HymtHealth> {
  if (!isHymtConfigured(cfg)) return { ok: false, message: 'Chưa cấu hình Base URL và Model' };
  const start = Date.now();
  try {
    // Lần gọi đầu model còn đang nạp nên chờ lâu hơn
    const sample = await hymtTranslate('Practice makes perfect.', cfg, 90_000);
    return { ok: true, message: 'Kết nối thành công', latencyMs: Date.now() - start, sample };
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } };
    const message = e.cause?.code ? `Không kết nối được (${e.cause.code})` : e.message;
    return { ok: false, message, latencyMs: Date.now() - start };
  }
}
