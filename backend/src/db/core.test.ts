import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('./migrate.ts');
const { get, run, tx } = await import('./index.ts');

test('chạy lại migration giữ nguyên cấu hình', () => {
  migrate();
  run("UPDATE settings SET value = 'false' WHERE key = 'allow_registration'");
  migrate();
  assert.equal(get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'")?.value, 'false');
});

test('giao dịch bị hủy khi vi phạm khóa ngoại', () => {
  migrate();
  assert.throws(() => tx(() => {
    run("INSERT INTO settings VALUES ('rollback', '1')");
    run("INSERT INTO activity (user_id, day) VALUES (42, '2026-12-01')");
  }), /FOREIGN KEY/);
  assert.equal(get("SELECT 1 FROM settings WHERE key = 'rollback'"), undefined);
});
