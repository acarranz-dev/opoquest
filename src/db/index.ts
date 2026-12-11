import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export { schema };

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

let instance: ReturnType<typeof create> | null = null;

function create(url: string) {
  return drizzle(neon(url), { schema });
}

/** Lazily connects so builds and pages work (with a notice) before the DB exists. */
export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
  instance ??= create(url);
  return instance;
}
