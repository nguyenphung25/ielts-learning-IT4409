import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { config } from '../config.ts';

if (config.dbPath !== ':memory:') fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

type P = SQLInputValue[];

/** Lấy nhiều dòng */
export const all = <T>(sql: string, ...p: P) => db.prepare(sql).all(...p) as T[];
/** Lấy một dòng (hoặc undefined) */
export const get = <T>(sql: string, ...p: P) => db.prepare(sql).get(...p) as T | undefined;
/** INSERT/UPDATE/DELETE → { changes, lastInsertRowid } */
export const run = (sql: string, ...p: P) => db.prepare(sql).run(...p);

/** Chạy nhiều câu lệnh trong một giao dịch: lỗi giữa chừng thì huỷ hết */
export function tx<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
