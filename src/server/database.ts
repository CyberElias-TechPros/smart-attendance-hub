// SLAMS SQLite / LibSQL database adapter (local SQLite file + Turso serverless).
//
// Implements the `D1Database` surface consumed by `src/server/db.ts` on top of
// `@libsql/client`, automatically applying any unapplied SQL migrations from
// `migrations/*.sql` on startup.

import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  createClient,
  type Client,
  type InArgs,
  type InStatement,
  type InValue,
  type ResultSet,
} from "@libsql/client";
import { getRepo, type D1Database, type D1PreparedStatement, type Repo } from "./db";
import type { Env } from "./handler";

const STATEMENT_SYMBOL = Symbol("slams.libsql.statement");

interface BoundStatement extends D1PreparedStatement {
  [STATEMENT_SYMBOL]: InStatement;
}

function normalizeArg(value: unknown): InValue {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (
    typeof value === "number" ||
    typeof value === "bigint" ||
    typeof value === "string" ||
    value instanceof ArrayBuffer ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  return String(value);
}

function mapRows<T>(rs: ResultSet): T[] {
  const { columns, rows } = rs;
  const out: T[] = new Array(rows.length);
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < columns.length; c++) {
      const val = row[c];
      obj[columns[c]] =
        typeof val === "bigint" && Number.isSafeInteger(Number(val)) ? Number(val) : val;
    }
    out[r] = obj as T;
  }
  return out;
}

function mapRunResult(rs: ResultSet): { success: boolean; meta: unknown } {
  const lastRowId =
    rs.lastInsertRowid !== undefined && Number.isSafeInteger(Number(rs.lastInsertRowid))
      ? Number(rs.lastInsertRowid)
      : rs.lastInsertRowid;
  return {
    success: true,
    meta: {
      changes: rs.rowsAffected,
      last_row_id: lastRowId ?? 0,
    },
  };
}

export interface LibSqlAdapter {
  db: D1Database;
  client: Client;
  close(): void;
}

/** Wrap a `@libsql/client` `Client` in the repository's `D1Database` interface. */
export function wrapLibSqlClient(client: Client): LibSqlAdapter {
  function makeStatement(sql: string, args: InArgs = []): BoundStatement {
    const inStmt: InStatement = { sql, args };
    const stmt: BoundStatement = {
      [STATEMENT_SYMBOL]: inStmt,
      bind(...values: unknown[]): D1PreparedStatement {
        return makeStatement(sql, values.map(normalizeArg));
      },
      async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
        const rs = await client.execute(inStmt);
        return { results: mapRows<T>(rs) };
      },
      async first<T = Record<string, unknown>>(): Promise<T | null> {
        const rs = await client.execute(inStmt);
        if (rs.rows.length === 0) return null;
        return mapRows<T>({ ...rs, rows: [rs.rows[0]] } as ResultSet)[0] ?? null;
      },
      async run(): Promise<{ success: boolean; meta: unknown }> {
        const rs = await client.execute(inStmt);
        return mapRunResult(rs);
      },
    };
    return stmt;
  }

  const db: D1Database = {
    prepare(sql: string): D1PreparedStatement {
      return makeStatement(sql);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]> {
      if (statements.length === 0) return [];
      const native: InStatement[] = [];
      let allNative = true;
      for (const s of statements) {
        const maybe = (s as Partial<BoundStatement>)[STATEMENT_SYMBOL];
        if (maybe) {
          native.push(maybe);
        } else {
          allNative = false;
          break;
        }
      }
      if (allNative) {
        const results = await client.batch(native, "write");
        return results.map((rs) => mapRunResult(rs) as T);
      }
      const out: T[] = [];
      for (const statement of statements) {
        out.push((await statement.run()) as T);
      }
      return out;
    },
  };

  return {
    db,
    client,
    close: () => client.close(),
  };
}

export interface LibSqlConfig {
  url?: string;
  authToken?: string;
}

export function resolveDatabaseConfig(overrides: LibSqlConfig = {}): {
  url: string;
  authToken?: string;
} {
  const url =
    overrides.url ||
    process.env.DATABASE_URL ||
    process.env.TURSO_DATABASE_URL ||
    process.env.LIBSQL_URL ||
    (process.env.VERCEL === "1"
      ? "file:/tmp/slams.db"
      : `file:${join(process.cwd(), ".data", "slams.db")}`);

  const authToken =
    overrides.authToken ||
    process.env.DATABASE_AUTH_TOKEN ||
    process.env.TURSO_AUTH_TOKEN ||
    process.env.LIBSQL_AUTH_TOKEN ||
    undefined;

  if (url.startsWith("file:") && url !== "file::memory:") {
    const filePath = url.slice("file:".length);
    if (filePath && filePath !== ":memory:") {
      mkdirSync(dirname(filePath), { recursive: true });
    }
  }

  return { url, authToken };
}

/** Apply all unapplied `migrations/*.sql` files in filename order. */
export async function applyLibSqlMigrations(client: Client): Promise<string[]> {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS _slams_migrations (
      name       TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);

  const existing = await client.execute("SELECT name FROM _slams_migrations");
  const applied = new Set(existing.rows.map((r) => String(r[0])));

  const files = readdirSync(join(process.cwd(), "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(process.cwd(), "migrations", file), "utf8");
    await client.executeMultiple(sql);
    await client.execute({
      sql: "INSERT INTO _slams_migrations (name, applied_at) VALUES (?, ?)",
      args: [file, Date.now()],
    });
    newlyApplied.push(file);
  }
  return newlyApplied;
}

export async function createLibSqlDatabase(config: LibSqlConfig = {}): Promise<LibSqlAdapter> {
  const resolved = resolveDatabaseConfig(config);
  const client = createClient({
    url: resolved.url,
    authToken: resolved.authToken,
  });
  if (resolved.url.startsWith("file:")) {
    await client.execute("PRAGMA busy_timeout = 5000;");
    if (resolved.url !== "file::memory:" && resolved.url !== ":memory:") {
      await client.execute("PRAGMA journal_mode = WAL;");
    }
  }
  await applyLibSqlMigrations(client);
  return wrapLibSqlClient(client);
}

// Global singleton across Next.js hot reloads in dev & warm serverless invocations.
const globalForDb = globalThis as unknown as {
  __slamsDbPromise?: Promise<LibSqlAdapter>;
};

export function getDatabase(): Promise<LibSqlAdapter> {
  if (!globalForDb.__slamsDbPromise) {
    globalForDb.__slamsDbPromise = createLibSqlDatabase().catch((err) => {
      globalForDb.__slamsDbPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__slamsDbPromise;
}

export async function getServerEnv(): Promise<Env> {
  const { db } = await getDatabase();
  return {
    DB: db,
    SLAMS_JWT_SECRET: process.env.SLAMS_JWT_SECRET,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
  };
}

export async function getServerRepo(): Promise<Repo> {
  const { db } = await getDatabase();
  return getRepo(db);
}
