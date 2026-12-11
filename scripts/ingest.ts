/**
 * Ingest the study material into the database.
 *
 *   npm run ingest              # ingest new/changed files, remove deleted ones
 *   npm run ingest -- --dry-run # only extract and report; touches no database
 *
 * The root folder comes from MATERIAL_ROOT (default "material"). Original files
 * stay on disk; only their text, page/section and metadata go to the database.
 */
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { extract, kindOf, type Extraction, type Kind } from "../src/lib/ingest/extract";

const ROOT = path.resolve(process.env.MATERIAL_ROOT ?? "material");
/** Folders and files under the root that are not study material. */
const SKIP_DIRS = new Set(["_DUPLICATS"]);
const SKIP_FILES = new Set(["INDEX.md"]);
const DRY_RUN = process.argv.includes("--dry-run");
const INSERT_BATCH = 200;

type Found = { abs: string; rel: string; kind: Kind };

async function walk(dir: string, out: Found[] = []): Promise<Found[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) await walk(abs, out);
      continue;
    }
    const kind = kindOf(entry.name);
    if (kind && !(dir === ROOT && SKIP_FILES.has(entry.name))) {
      out.push({ abs, rel: path.relative(ROOT, abs).split(path.sep).join("/"), kind });
    }
  }
  return out;
}

async function sha256(file: string): Promise<string> {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function main() {
  const files = (await walk(ROOT)).sort((a, b) => a.rel.localeCompare(b.rel));
  console.log(`Arrel: ${ROOT}\nFitxers acceptats: ${files.length}${DRY_RUN ? " (dry run)" : ""}`);

  const dbModule = DRY_RUN ? null : await import("../src/db");
  const db = dbModule ? { db: dbModule.getDb(), schema: dbModule.schema } : null;
  const { eq, inArray, notInArray } = await import("drizzle-orm");
  const known = new Map<string, { id: number; sha256: string }>();
  if (db) {
    for (const d of await db.db
      .select({ id: db.schema.documents.id, path: db.schema.documents.path, sha256: db.schema.documents.sha256 })
      .from(db.schema.documents)) {
      known.set(d.path, d);
    }
  }

  const stats = { new: 0, changed: 0, unchanged: 0, chunks: 0, needsOcr: [] as string[], errors: [] as string[] };

  for (const [i, f] of files.entries()) {
    const hash = await sha256(f.abs);
    const prev = known.get(f.rel);
    if (prev?.sha256 === hash) {
      stats.unchanged++;
      continue;
    }

    let ex: Extraction | null = null;
    let error: string | null = null;
    try {
      ex = await extract(f.abs, f.kind);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
      stats.errors.push(`${f.rel}: ${error}`);
    }
    const status = error ? "error" : ex!.needsOcr ? "needs_ocr" : "ok";
    if (status === "needs_ocr") stats.needsOcr.push(f.rel);
    stats.chunks += ex?.chunks.length ?? 0;
    if (prev) stats.changed++;
    else stats.new++;
    process.stdout.write(`\r[${i + 1}/${files.length}] ${f.rel.slice(-70).padEnd(70)}`);

    if (!db) continue;
    const { documents, chunks } = db.schema;
    const values = {
      path: f.rel,
      kind: f.kind,
      sha256: hash,
      bytes: (await stat(f.abs)).size,
      pages: ex?.pages ?? null,
      status: status as "ok" | "needs_ocr" | "error",
      error,
      ingestedAt: new Date(),
    };
    let docId: number;
    if (prev) {
      await db.db.update(documents).set(values).where(eq(documents.id, prev.id));
      await db.db.delete(chunks).where(eq(chunks.documentId, prev.id));
      docId = prev.id;
    } else {
      [{ id: docId }] = await db.db.insert(documents).values(values).returning({ id: documents.id });
    }
    const rows = (ex?.chunks ?? []).map((c, ordinal) => ({
      documentId: docId,
      page: c.page,
      section: c.section,
      ordinal,
      text: c.text,
      charCount: c.text.length,
    }));
    for (let j = 0; j < rows.length; j += INSERT_BATCH) {
      await db.db.insert(chunks).values(rows.slice(j, j + INSERT_BATCH));
    }
  }

  let removed = 0;
  if (db) {
    const { documents } = db.schema;
    const present = files.map((f) => f.rel);
    const gone = present.length
      ? await db.db.select({ id: documents.id }).from(documents).where(notInArray(documents.path, present))
      : [];
    if (gone.length) {
      await db.db.delete(documents).where(inArray(documents.id, gone.map((g) => g.id)));
      removed = gone.length;
    }
  }

  console.log(
    `\n\nNous: ${stats.new} · Canviats: ${stats.changed} · Sense canvis: ${stats.unchanged} · Eliminats: ${removed}` +
      `\nFragments generats: ${stats.chunks}` +
      `\nCal OCR (${stats.needsOcr.length}):${stats.needsOcr.map((p) => `\n  - ${p}`).join("")}` +
      `\nErrors (${stats.errors.length}):${stats.errors.map((p) => `\n  - ${p}`).join("")}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
