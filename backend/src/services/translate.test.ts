import { after, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
for (const name of ['TRANSLATE_PROVIDER', 'HYMT_BASE_URL', 'HYMT_MODEL', 'HYMT_API_KEY', 'HYMT_PROMPT_STYLE']) delete process.env[name];
const { migrate } = await import('../db/migrate.ts');
const { closeDb, run } = await import('../db/index.ts');
const service = await import('./translate.ts');
const { buildPrompt } = await import('./translate/hymt.ts');
await migrate();
after(async () => {
  await closeDb();
});

const calls: string[] = [];
let down: string[] = [];

mock.method(console, 'warn', () => {});
mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
  const url = new URL(input);
  const source = url.hostname.includes('googleapis') ? 'google' : url.hostname.includes('mymemory') ? 'mymemory' : 'hymt';
  calls.push(source);
  if (down.includes(source)) return new Response('', { status: 503 });
  if (source === 'google') {
    const q = url.searchParams.get('q') ?? '';
    return Response.json([[[q.split('\n').map((line) => `g:${line}`).join('\n'), q]]]);
  }
  if (source === 'mymemory') {
    return Response.json({ responseStatus: 200, responseData: { translatedText: `m:${url.searchParams.get('q')}` } });
  }
  const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
  return Response.json({ choices: [{ message: { content: `"h:${body.messages[0].content.split('\n\n')[1]}"` } }] });
});

const hymt = { hymtBaseUrl: 'http://localhost:8080/v1', hymtModel: 'hy-mt' };

beforeEach(async () => {
  await run("DELETE FROM settings WHERE key <> 'allow_registration'");
  await run('DELETE FROM translation_cache');
  service.resetProviderHealth();
  calls.length = 0;
  down = [];
});

test('mẫu prompt theo phiên bản model', () => {
  assert.equal(buildPrompt('Hi', 'hymt15'), 'Translate the following segment into Vietnamese, without additional explanation.\n\nHi');
  assert.match(buildPrompt('Hi', 'hymt2'), /only output the translated result[^\n]*:\n\nHi$/);
});

test('chế độ tự động: Hy-MT khi có cấu hình, hỏng thì Google rồi MyMemory', async () => {
  assert.equal(await service.resolveProvider(), 'google');
  await service.updateTranslateConfig(hymt);
  assert.equal(await service.resolveProvider(), 'hymt');
  assert.equal(await service.resolveProvider('google'), 'google');
  assert.equal(await service.translate('one'), 'h:one');

  down = ['hymt'];
  assert.equal(await service.translate('two'), 'g:two');
  assert.equal((await service.providerStatus()).hymtAvailable, false);

  down = ['google'];
  assert.equal(await service.translate('three'), 'm:three');
  down = ['google', 'mymemory'];
  service.resetProviderHealth();
  await service.updateTranslateConfig({ translateProvider: 'google' });
  assert.equal(await service.translate('four'), '');
});

test('dịch nhiều đoạn: giữ thứ tự, gộp đoạn trùng và dùng lại cache', async () => {
  assert.deepEqual(await service.translateBatch(['a', ' ', 'b', 'a']), ['g:a', '', 'g:b', 'g:a']);
  assert.deepEqual(calls, ['google']);
  assert.deepEqual(await service.translateBatch(['b', 'a']), ['g:b', 'g:a']);
  assert.equal(calls.length, 1);
  // Cache của Hy-MT tách riêng với dịch máy
  await service.updateTranslateConfig(hymt);
  assert.equal(await service.translate('a'), 'h:a');
});

test('khoá API luôn được che và không đi theo sang máy chủ model khác', async () => {
  const saved = await service.updateTranslateConfig({ ...hymt, hymtApiKey: 'sk-secret-123456' });
  assert.equal(saved.hasApiKey, true);
  assert.equal(saved.hymtApiKey, '••••3456');
  assert.equal(JSON.stringify(saved).includes('sk-secret'), false);
  await service.updateTranslateConfig({ hymtApiKey: saved.hymtApiKey });
  assert.equal((await service.getTranslateConfig()).hymtApiKey, 'sk-secret-123456');
  await service.updateTranslateConfig({ hymtBaseUrl: 'http://other:8000/v1' });
  assert.equal((await service.publicTranslateConfig()).hasApiKey, false);
  await assert.rejects(() => service.updateTranslateConfig({ hymtBaseUrl: 'file:///etc/passwd' }));
});
