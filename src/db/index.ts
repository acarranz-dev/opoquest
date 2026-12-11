import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import * as schema from "./schema";

export { schema };

/**
 * Local mode (OPOQUEST_LOCAL=1): the app runs on the student's own computer and
 * keeps every piece of data in an embedded Postgres (PGlite) under ./dades/db.
 * Otherwise it uses the cloud database in DATABASE_URL (Vercel + Neon).
 */
export function isLocalMode(): boolean {
  return process.env.OPOQUEST_LOCAL === "1";
}

export function localDataDir(): string {
  return process.env.OPOQUEST_DATA_DIR ?? path.join(process.cwd(), "dades", "db");
}

export function isDbConfigured(): boolean {
  return isLocalMode() || Boolean(process.env.DATABASE_URL);
}

function createNeon(url: string) {
  return drizzleNeon(neon(url), { schema });
}

/** Both drivers expose the same query builder; typed as one so callers don't care which. */
type Db = ReturnType<typeof createNeon>;

// Kept on globalThis so dev reloads don't open the local database twice (PGlite allows one owner).
const g = globalThis as unknown as { __opoquestDb?: Db; __opoquestPglite?: PGlite };

/** The embedded database client (local mode only), for migrations and imports. */
export function getPglite(): PGlite {
  g.__opoquestPglite ??= new PGlite(localDataDir());
  return g.__opoquestPglite;
}

/** Lazily connects so builds and pages work (with a notice) before the DB exists. */
export function getDb(): Db {
  if (g.__opoquestDb) return g.__opoquestDb;
  if (isLocalMode()) {
    g.__opoquestDb = drizzlePglite(getPglite(), { schema }) as unknown as Db;
  } else {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
    g.__opoquestDb = createNeon(url);
  }
  return g.__opoquestDb;
}
