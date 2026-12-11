/**
 * Local mode helpers.
 *
 *   npm run local:export -- [file]   (on the main computer, with DATABASE_URL)
 *     Saves the syllabus (documents, text fragments, topics, concepts) from the
 *     cloud database to dades/temari.json.gz. Contains copyrighted text: never commit it.
 *
 *   npm run local:setup              (on the student's computer, OPOQUEST_LOCAL=1)
 *     Creates/updates the local database and, if it is empty, loads
 *     dades/temari.json.gz. The student's own data (plan, progress) is never touched.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { asc, count, gt } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { drizzle } from "drizzle-orm/pglite";
import { getDb, getPglite, isLocalMode, localDataDir, schema } from "../src/db";

const DEFAULT_FILE = path.join(process.cwd(), "dades", "temari.json.gz");

/** Copied in this order so foreign keys always point to rows already loaded. */
const TABLES = [
  ["subjects", schema.subjects],
  ["documents", schema.documents],
  ["chunks", schema.chunks],
  ["topics", schema.topics],
  ["topic_sources", schema.topicSources],
  ["concepts", schema.concepts],
] as const;

type Dump = { version: 1; exportedAt: string; tables: Record<string, Record<string, unknown>[]> };

async function exportSyllabus(file: string) {
  if (isLocalMode()) throw new Error("L'exportació es fa des de la base de dades del núvol (sense OPOQUEST_LOCAL).");
  const db = getDb();
  const dump: Dump = { version: 1, exportedAt: new Date().toISOString(), tables: {} };
  for (const [name, table] of TABLES) {
    const rows: Record<string, unknown>[] = [];
    if ("id" in table) {
      // Paged by id: the chunks table is large.
      let last = 0;
      for (;;) {
        const page = await db.select().from(table).where(gt(table.id, last)).orderBy(asc(table.id)).limit(2000);
        if (!page.length) break;
        rows.push(...page);
        last = page[page.length - 1].id;
      }
    } else {
      rows.push(...(await db.select().from(table)));
    }
    dump.tables[name] = rows;
    console.log(`${name}: ${rows.length}`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(dump)));
  console.log(`Desat a ${file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
}

/** JSON turns timestamps into strings; drizzle wants Date objects back. */
function revive(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = typeof v === "string" && k.endsWith("At") ? new Date(v) : v;
  return out;
}

async function setup(file: string) {
  if (!isLocalMode()) throw new Error("local:setup només funciona en mode local (OPOQUEST_LOCAL=1).");
  fs.mkdirSync(localDataDir(), { recursive: true });
  const db = drizzle(getPglite(), { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  console.log(`Base de dades local a punt: ${localDataDir()}`);

  const [{ n }] = await db.select({ n: count() }).from(schema.topics);
  if (n > 0) {
    console.log(`El temari ja està carregat (${n} temes).`);
    return;
  }
  if (!fs.existsSync(file)) {
    console.log(`Encara no hi ha temari: posa el fitxer temari.json.gz a ${path.dirname(file)} i torna a arrencar.`);
    return;
  }

  const dump = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8")) as Dump;
  for (const [name, table] of TABLES) {
    const rows = (dump.tables[name] ?? []).map(revive);
    for (let i = 0; i < rows.length; i += 500) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await db.insert(table).values(rows.slice(i, i + 500) as any);
    }
    if ("id" in table) {
      // Ids were copied as they are; move the counters past them.
      await getPglite().query(
        `select setval(pg_get_serial_sequence('${name}', 'id'), coalesce((select max(id) from ${name}), 0) + 1, false)`,
      );
    }
    console.log(`${name}: ${rows.length}`);
  }
  console.log("Temari carregat.");
}

const [cmd, arg] = process.argv.slice(2);
const file = arg ? path.resolve(arg) : DEFAULT_FILE;
const run = cmd === "export" ? exportSyllabus(file) : cmd === "setup" ? setup(file) : null;
if (!run) {
  console.error("Ús: local.ts export [fitxer] | setup [fitxer]");
  process.exit(1);
}
run
  .then(async () => {
    if (isLocalMode()) await getPglite().close();
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
