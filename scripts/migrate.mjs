#!/usr/bin/env node
// Applies any pending SQL migrations in `migrations/*.sql` against the
// configured SQLite / LibSQL / Turso database (local `.data/slams.db` by default).

import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { createClient } from "@libsql/client";

const url =
  process.env.DATABASE_URL ||
  process.env.TURSO_DATABASE_URL ||
  process.env.LIBSQL_URL ||
  `file:${join(process.cwd(), ".data", "slams.db")}`;

const authToken =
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

const client = createClient({ url, authToken });

try {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS _slams_migrations (
      name       TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);

  const existing = await client.execute("SELECT name FROM _slams_migrations");
  const applied = new Set(existing.rows.map((r) => String(r[0])));

  const migrationsDir = join(process.cwd(), "migrations");
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(migrationsDir, file), "utf8");
    await client.executeMultiple(sql);
    await client.execute({
      sql: "INSERT INTO _slams_migrations (name, applied_at) VALUES (?, ?)",
      args: [file, Date.now()],
    });
    console.log(`[db:migrate] applied ${file}`);
    count++;
  }

  console.log(
    count === 0
      ? `[db:migrate] database is up to date (${files.length} migrations)`
      : `[db:migrate] applied ${count} migration(s)`,
  );
} finally {
  client.close();
}
