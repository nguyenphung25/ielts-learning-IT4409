import { db, get, run, tx } from './index.ts';
import { MIGRATIONS } from './migrations/index.ts';

export function migrate() {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  for (const { id, sql } of MIGRATIONS) {
    tx(() => {
      if (get('SELECT 1 FROM _migrations WHERE id = ?', id)) return;
      db.exec(sql);
      run('INSERT INTO _migrations (id) VALUES (?)', id);
    });
  }
}
