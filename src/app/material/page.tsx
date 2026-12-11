import Link from "next/link";
import { connection } from "next/server";
import { asc, count, eq } from "drizzle-orm";
import { getDb, isDbConfigured, schema } from "@/db";
import { DbNotice } from "./db-notice";

export const metadata = { title: "Material — OpoQuest" };

const STATUS_LABEL = {
  ok: { text: "Text", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300" },
  needs_ocr: { text: "Cal OCR", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300" },
  error: { text: "Error", className: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300" },
} as const;

export default async function MaterialPage() {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;

  const { documents, chunks } = schema;
  const rows = await getDb()
    .select({
      id: documents.id,
      path: documents.path,
      pages: documents.pages,
      status: documents.status,
      chunks: count(chunks.id),
    })
    .from(documents)
    .leftJoin(chunks, eq(chunks.documentId, documents.id))
    .groupBy(documents.id)
    .orderBy(asc(documents.path));

  // Group by folder (everything but the file name).
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const folder = row.path.includes("/") ? row.path.slice(0, row.path.lastIndexOf("/")) : "(arrel)";
    groups.set(folder, [...(groups.get(folder) ?? []), row]);
  }
  const totalChunks = rows.reduce((sum, r) => sum + r.chunks, 0);
  const needsOcr = rows.filter((r) => r.status === "needs_ocr").length;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← OpoQuest
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Material carregat</h1>
        <p className="text-foreground/70">
          {rows.length} documents · {totalChunks} fragments · {needsOcr} pendents d&apos;OCR
        </p>
      </header>

      {rows.length === 0 && (
        <p className="rounded-xl border border-foreground/10 p-5 text-foreground/70">
          Encara no hi ha res. Executa <code className="font-mono">npm run ingest</code>.
        </p>
      )}

      {[...groups].map(([folder, docs]) => (
        <section key={folder} className="flex flex-col gap-2">
          <h2 className="font-mono text-sm font-semibold text-foreground/80">{folder}</h2>
          <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {docs.map((doc) => {
              const status = STATUS_LABEL[doc.status];
              return (
                <li key={doc.id}>
                  <Link
                    href={`/material/${doc.id}`}
                    className="flex items-center justify-between gap-4 px-4 py-2.5 hover:bg-foreground/5"
                  >
                    <span className="truncate">{doc.path.slice(doc.path.lastIndexOf("/") + 1)}</span>
                    <span className="flex shrink-0 items-center gap-3 text-xs text-foreground/60">
                      {doc.pages !== null && <span>{doc.pages} pàg.</span>}
                      <span>{doc.chunks} fragm.</span>
                      <span className={`rounded-full px-2 py-0.5 font-medium ${status.className}`}>{status.text}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
