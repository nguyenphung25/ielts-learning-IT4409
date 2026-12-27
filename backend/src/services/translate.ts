import { z } from 'zod';
import { all, get, run, tx } from '../db/index.ts';
import { googleTranslateBatch } from './translate/google.ts';
import { hymtHealth, hymtTranslate, isHymtConfigured, type HymtConfig } from './translate/hymt.ts';
import { mymemoryTranslate } from './translate/mymemory.ts';

const PROVIDERS = ['auto', 'google', 'hymt'] as const;
const STYLES = ['hymt2', 'hymt15'] as const;
const MASK = '••••';

export type ProviderChoice = (typeof PROVIDERS)[number];

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

const baseUrlSchema = z.string().trim().max(300)
  .refine((v) => v === '' || isHttpUrl(v), 'Base URL phải là địa chỉ http(s) hợp lệ');

export const translatePatchSchema = z.object({
  translateProvider: z.enum(PROVIDERS),
  hymtBaseUrl: baseUrlSchema,
  hymtModel: z.string().trim().max(200),
  hymtApiKey: z.string().trim().max(300),
  hymtPromptStyle: z.enum(STYLES),
}).partial();

export type TranslatePatch = z.infer<typeof translatePatchSchema>;

export interface TranslateConfig {
  translateProvider: ProviderChoice;
  hymtBaseUrl: string;
  hymtModel: string;
  hymtApiKey: string;
  hymtPromptStyle: (typeof STYLES)[number];
}

const KEYS: Record<keyof TranslateConfig, string> = {
  translateProvider: 'translate_provider',
  hymtBaseUrl: 'hymt_base_url',
  hymtModel: 'hymt_model',
  hymtApiKey: 'hymt_api_key',
  hymtPromptStyle: 'hymt_prompt_style',
};

const oneOf = <T extends string>(list: readonly T[], value: string | undefined, fallback: T) =>
  list.find((item) => item === value) ?? fallback;

/** Cấu hình admin lưu trong bảng settings, thiếu khoá nào thì lấy biến môi trường. */
export async function getTranslateConfig(): Promise<TranslateConfig> {
  const rows = await all<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key LIKE 'hymt_%' OR key = 'translate_provider'",
  );
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const env = process.env;
  const envBaseUrl = env.HYMT_BASE_URL?.trim() ?? '';
  const hymtBaseUrl = stored.get(KEYS.hymtBaseUrl) ?? envBaseUrl;
  return {
    translateProvider: oneOf(PROVIDERS, stored.get(KEYS.translateProvider) ?? env.TRANSLATE_PROVIDER, 'auto'),
    hymtBaseUrl,
    hymtModel: stored.get(KEYS.hymtModel) ?? env.HYMT_MODEL?.trim() ?? '',
    // Khoá trong biến môi trường chỉ đi kèm đúng địa chỉ trong biến môi trường
    hymtApiKey: stored.get(KEYS.hymtApiKey) ?? (hymtBaseUrl === envBaseUrl ? env.HYMT_API_KEY ?? '' : ''),
    hymtPromptStyle: oneOf(STYLES, stored.get(KEYS.hymtPromptStyle) ?? env.HYMT_PROMPT_STYLE, 'hymt2'),
  };
}

const toHymt = (c: TranslateConfig): HymtConfig => ({
  baseUrl: c.hymtBaseUrl,
  model: c.hymtModel,
  apiKey: c.hymtApiKey,
  promptStyle: c.hymtPromptStyle,
});

/** Bản trả cho trình duyệt: khoá API chỉ hiện dạng che. */
export async function publicTranslateConfig() {
  const c = await getTranslateConfig();
  const key = c.hymtApiKey;
  return {
    ...c,
    hymtApiKey: key ? MASK + (key.length > 8 ? key.slice(-4) : '') : '',
    hasApiKey: Boolean(key),
    hymtConfigured: isHymtConfigured(toHymt(c)),
  };
}

export async function updateTranslateConfig(patch: TranslatePatch) {
  const next = translatePatchSchema.parse(patch);
  // Gửi lại khoá đã che → giữ khoá cũ
  if (next.hymtApiKey?.startsWith(MASK)) delete next.hymtApiKey;
  // Đổi máy chủ model mà không nhập khoá mới → không gửi khoá cũ sang máy chủ khác
  if (
    next.hymtBaseUrl !== undefined
    && next.hymtApiKey === undefined
    && next.hymtBaseUrl !== (await getTranslateConfig()).hymtBaseUrl
  ) {
    next.hymtApiKey = '';
  }
  await tx(async () => {
    for (const [field, value] of Object.entries(next)) {
      await run(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        KEYS[field as keyof TranslateConfig],
        value,
      );
    }
  });
  resetProviderHealth();
  return publicTranslateConfig();
}

// Nguồn vừa lỗi thì tạm bỏ qua, tránh để mọi request chờ hết timeout
let hymtDownUntil = 0;
let googleDownUntil = 0;
const COOLDOWN_MS = 60_000;

export function resetProviderHealth() {
  hymtDownUntil = 0;
  googleDownUntil = 0;
}

export async function resolveProvider(choice?: ProviderChoice, config?: TranslateConfig): Promise<'google' | 'hymt'> {
  const cfg = config ?? (await getTranslateConfig());
  if ((choice ?? cfg.translateProvider) === 'google') return 'google';
  return isHymtConfigured(toHymt(cfg)) && Date.now() >= hymtDownUntil ? 'hymt' : 'google';
}

export async function providerStatus() {
  const config = await getTranslateConfig();
  return {
    selected: config.translateProvider,
    active: await resolveProvider(undefined, config),
    hymtConfigured: isHymtConfigured(toHymt(config)),
    hymtAvailable: Date.now() >= hymtDownUntil,
    googleAvailable: Date.now() >= googleDownUntil,
  };
}

export async function testHymt(override: TranslatePatch = {}) {
  const saved = await getTranslateConfig();
  const next = { ...saved, ...translatePatchSchema.parse(override) };
  if (override.hymtApiKey === undefined || override.hymtApiKey.startsWith(MASK)) {
    next.hymtApiKey = next.hymtBaseUrl === saved.hymtBaseUrl ? saved.hymtApiKey : '';
  }
  return hymtHealth(toHymt(next));
}

const readCache = async (key: string) =>
  (await get<{ result: string }>('SELECT result FROM translation_cache WHERE text = ?', key))?.result;
const writeCache = (key: string, result: string) =>
  run(
    'INSERT INTO translation_cache (text, result) VALUES (?, ?) ON CONFLICT (text) DO UPDATE SET result = excluded.result',
    key,
    result,
  );

// Bản dịch Google/MyMemory dùng khoá là chính văn bản; Hy-MT tách theo máy chủ + model + mẫu prompt
const hymtKey = (c: TranslateConfig, text: string) =>
  ['hymt', c.hymtBaseUrl, c.hymtModel, c.hymtPromptStyle, text].join('\u0001');

/** Lấy từ cache vào `out`, trả về những đoạn còn thiếu. */
async function fromCache(texts: string[], keyOf: (t: string) => string, out: Map<string, string>) {
  const missing: string[] = [];
  for (const text of texts) {
    const hit = await readCache(keyOf(text));
    if (hit !== undefined) out.set(text, hit);
    else missing.push(text);
  }
  return missing;
}

async function viaHymt(texts: string[], config: TranslateConfig, out: Map<string, string>) {
  const queue = await fromCache(texts, (t) => hymtKey(config, t), out);
  // Model cục bộ thường chạy một GPU/CPU → tối đa 2 câu cùng lúc
  const worker = async () => {
    while (queue.length && Date.now() >= hymtDownUntil) {
      const text = queue.shift()!;
      try {
        const result = await hymtTranslate(text, toHymt(config));
        out.set(text, result);
        await writeCache(hymtKey(config, text), result);
      } catch (err) {
        hymtDownUntil = Date.now() + COOLDOWN_MS;
        console.warn('[translate] Hy-MT lỗi, chuyển sang dịch máy:', (err as Error).message);
      }
    }
  };
  await Promise.all([worker(), worker()]);
}

async function viaMachine(texts: string[], out: Map<string, string>) {
  const missing = await fromCache(texts, (t) => t, out);
  if (!missing.length) return;
  const save = async (text: string, result: string) => {
    if (!result) return;
    out.set(text, result);
    await writeCache(text, result);
  };

  if (Date.now() >= googleDownUntil) {
    try {
      const results = await googleTranslateBatch(missing);
      for (let i = 0; i < missing.length; i++) await save(missing[i], results[i]);
      return;
    } catch (err) {
      googleDownUntil = Date.now() + COOLDOWN_MS;
      console.warn('[translate] Google lỗi, chuyển sang MyMemory:', (err as Error).message);
    }
  }
  let failures = 0;
  for (const text of missing) {
    try {
      await save(text, await mymemoryTranslate(text));
      failures = 0;
    } catch {
      if (++failures >= 3) break;
    }
  }
}

/** Dịch Anh → Việt nhiều đoạn, giữ nguyên thứ tự; đoạn nào không dịch được trả chuỗi rỗng. */
export async function translateBatch(texts: string[], opts: { provider?: ProviderChoice } = {}): Promise<string[]> {
  const keys = texts.map((t) => t.trim());
  const unique = [...new Set(keys.filter(Boolean))];
  const out = new Map<string, string>();
  const config = await getTranslateConfig();
  if ((await resolveProvider(opts.provider, config)) === 'hymt') await viaHymt(unique, config, out);
  await viaMachine(unique.filter((t) => !out.has(t)), out);
  return keys.map((k) => out.get(k) ?? '');
}

/** Dịch một đoạn, có cache trong PostgreSQL. Lỗi mạng trả về chuỗi rỗng để không làm gián đoạn popover. */
export async function translate(text: string): Promise<string> {
  return (await translateBatch([text]))[0];
}
