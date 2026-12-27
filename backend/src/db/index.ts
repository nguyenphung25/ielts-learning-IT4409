import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import pg from 'pg';
import { config } from '../config.ts';

// Ép BIGINT (OID 20: COUNT/SUM) và NUMERIC (OID 1700) về number thay vì string
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));

export type SqlParam = string | number | boolean | Buffer | Uint8Array | null | undefined;

interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

interface Executor {
  query<T = Record<string, unknown>>(sql: string, params: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

/** Chuyển placeholder `?` sang `$1, $2, ...` cho PostgreSQL, bỏ qua `?` bên trong chuỗi `'...'` hoặc comment `-- ...`. */
export function toPgSql(sql: string): string {
  let out = '';
  let idx = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (inLineComment) {
      out += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (!inSingle && !inDouble && ch === '-' && next === '-') {
      inLineComment = true;
      out += '--';
      i++;
      continue;
    }
    if (!inDouble && ch === "'") {
      out += ch;
      if (inSingle && next === "'") {
        out += next;
        i++;
      } else {
        inSingle = !inSingle;
      }
      continue;
    }
    if (!inSingle && ch === '"') {
      inDouble = !inDouble;
      out += ch;
      continue;
    }
    if (!inSingle && !inDouble && ch === '?') {
      out += `$${++idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function shouldUseSsl(url: string): boolean {
  if (/sslmode=disable/i.test(url)) return false;
  if (/sslmode=(require|verify-ca|verify-full)/i.test(url)) return true;
  return !/(localhost|127\.0\.0\.1|@postgres:|@db:)/i.test(url);
}

interface BackendDriver {
  kind: 'pg' | 'pglite';
  executor: Executor;
  transaction<T>(fn: (exec: Executor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

async function createDriver(): Promise<BackendDriver> {
  if (config.databaseUrl) {
    const pool = new pg.Pool({
      connectionString: config.databaseUrl,
      ssl: shouldUseSsl(config.databaseUrl) ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.PG_POOL_MAX ?? 15),
    });
    const wrap = (client: pg.Pool | pg.PoolClient): Executor => ({
      async query<T>(sql: string, params: unknown[]) {
        const res = await client.query(toPgSql(sql), params);
        return { rows: res.rows as T[], rowCount: res.rowCount ?? 0 };
      },
      async exec(sql: string) {
        await client.query(sql);
      },
    });
    return {
      kind: 'pg',
      executor: wrap(pool),
      async transaction<T>(fn: (exec: Executor) => Promise<T>): Promise<T> {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn(wrap(client));
          await client.query('COMMIT');
          return result;
        } catch (err) {
          await client.query('ROLLBACK').catch(() => undefined);
          throw err;
        } finally {
          client.release();
        }
      },
      async close() {
        await pool.end();
      },
    };
  }

  if (config.isProd && !process.env.NODE_TEST_CONTEXT) {
    throw new Error('Thiếu biến môi trường DATABASE_URL (PostgreSQL). Hãy cấu hình kết nối PostgreSQL.');
  }

  // Dev/Test không đặt DATABASE_URL → dùng PGlite (động cơ PostgreSQL nhúng chuẩn 100%)
  const { PGlite } = await import('@electric-sql/pglite');
  const dataDir = config.pgliteDir === ':memory:' ? undefined : config.pgliteDir;
  if (dataDir) fs.mkdirSync(dataDir, { recursive: true });
  const pglite = new PGlite(dataDir, {
    parsers: {
      20: (v: string) => Number(v),
      1700: (v: string) => Number(v),
    },
  });
  await pglite.waitReady;

  const wrapPglite = (runner: Pick<typeof pglite, 'query' | 'exec'>): Executor => ({
    async query<T>(sql: string, params: unknown[]) {
      const res = await runner.query<T>(toPgSql(sql), params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string) {
      await runner.exec(sql);
    },
  });

  return {
    kind: 'pglite',
    executor: wrapPglite(pglite),
    async transaction<T>(fn: (exec: Executor) => Promise<T>): Promise<T> {
      return pglite.transaction(async (txRunner) => fn(wrapPglite(txRunner)));
    },
    async close() {
      await pglite.close();
    },
  };
}

let driverPromise: Promise<BackendDriver> | null = null;
function getDriver(): Promise<BackendDriver> {
  driverPromise ??= createDriver();
  return driverPromise;
}

const txStorage = new AsyncLocalStorage<Executor>();

async function activeExecutor(): Promise<Executor> {
  return txStorage.getStore() ?? (await getDriver()).executor;
}

const normalizeParams = (params: SqlParam[]) => params.map((p) => (p === undefined ? null : p));

/** Lấy nhiều dòng */
export async function all<T = Record<string, unknown>>(sql: string, ...p: SqlParam[]): Promise<T[]> {
  const exec = await activeExecutor();
  return (await exec.query<T>(sql, normalizeParams(p))).rows;
}

/** Lấy một dòng (hoặc undefined) */
export async function get<T = Record<string, unknown>>(sql: string, ...p: SqlParam[]): Promise<T | undefined> {
  const exec = await activeExecutor();
  return (await exec.query<T>(sql, normalizeParams(p))).rows[0];
}

/** INSERT / UPDATE / DELETE → { changes } (dùng `RETURNING id` với `get()` khi cần lấy id mới) */
export async function run(sql: string, ...p: SqlParam[]): Promise<{ changes: number }> {
  const exec = await activeExecutor();
  const res = await exec.query(sql, normalizeParams(p));
  return { changes: res.rowCount };
}

/** Chạy script DDL nhiều câu lệnh (dùng cho migration) */
export async function exec(sql: string): Promise<void> {
  const runner = await activeExecutor();
  await runner.exec(sql);
}

/** Chạy nhiều câu lệnh trong một transaction PostgreSQL; hỗ trợ gọi lồng nhau qua SAVEPOINT */
let savepointSeq = 0;
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  const existing = txStorage.getStore();
  if (existing) {
    const sp = `sp_${++savepointSeq}`;
    await existing.exec(`SAVEPOINT ${sp}`);
    try {
      const result = await fn();
      await existing.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (err) {
      await existing.exec(`ROLLBACK TO SAVEPOINT ${sp}`).catch(() => undefined);
      throw err;
    }
  }
  const driver = await getDriver();
  return driver.transaction((clientExec) => txStorage.run(clientExec, fn));
}

/** Đóng kết nối PostgreSQL gọn gàng (dùng khi tắt server hoặc kết thúc bộ test) */
export async function closeDb(): Promise<void> {
  if (!driverPromise) return;
  const driver = await driverPromise;
  driverPromise = null;
  await driver.close();
}

export const db = { all, get, run, exec, tx, closeDb };
