import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from 'node:sqlite';

const defaultPath = fileURLToPath(new URL('../../data/ielts-learning.db', import.meta.url));
const configuredPath = process.env.DB_PATH ?? defaultPath;
if (configuredPath !== ':memory:') mkdirSync(dirname(resolve(configuredPath)), { recursive: true });

export const db = new DatabaseSync(configuredPath);
db.exec('PRAGMA foreign_keys = ON');

export function all<T>(sql: string, ...params: SQLInputValue[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function get<T>(sql: string, ...params: SQLInputValue[]): T | null {
  return (db.prepare(sql).get(...params) as T | undefined) ?? null;
}

export function run(sql: string, ...params: SQLInputValue[]) {
  return db.prepare(sql).run(...params);
}

export function tx<T>(work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export type DbValue = SQLOutputValue;
