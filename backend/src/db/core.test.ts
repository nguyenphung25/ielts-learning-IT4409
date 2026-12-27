import { after, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('./migrate.ts');
const { closeDb, get, run, tx } = await import('./index.ts');

after(async () => {
  await closeDb();
});

test('chạy lại migration giữ nguyên cấu hình', async () => {
  await migrate();
  await run("UPDATE settings SET value = 'false' WHERE key = 'allow_registration'");
  await migrate();
  assert.equal((await get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'"))?.value, 'false');
});

test('giao dịch bị hủy khi vi phạm khóa ngoại', async () => {
  await migrate();
  await assert.rejects(tx(async () => {
    await run("INSERT INTO settings VALUES ('rollback', '1')");
    await run("INSERT INTO activity (user_id, day) VALUES (42, '2026-12-01')");
  }), /foreign key/i);
  assert.equal(await get("SELECT 1 FROM settings WHERE key = 'rollback'"), undefined);
});
