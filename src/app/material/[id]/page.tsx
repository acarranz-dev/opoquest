import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb, isDbConfigured, schema } from "@/db";
import { DbNotice } from "../db-notice";

export default async function DocumentPage({ params }: PageProps<"/material/[id]">) {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const db = getDb();
  const { documents, chunks } = schema;
  const [doc] = await db.select().from(documents).where(eq(documents.id, id));
  if (!doc) notFound();
  const parts = await db.select().from(chunks).where(eq(chunks.documentId, id)).orderBy(asc(chunks.ordinal));

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/material" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← Material
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{doc.path.slice(doc.path.lastIndexOf("/") + 1)}</h1>
        <p className="font-mono text-xs text-foreground/60">{doc.path}</p>
        <p className="text-sm text-foreground/70">
          {doc.kind.toUpperCase()}
          {doc.pages !== null && ` · ${doc.pages} pàgines`} · {parts.length} fragments
          {doc.status === "needs_ocr" && " · sense text extraïble (cal OCR)"}
          {doc.status === "error" && ` · error: ${doc.error}`}
        </p>
      </header>

      <ol className="flex flex-col gap-4">
        {parts.map((part) => (
          <li key={part.id} id={`f${part.id}`} className="scroll-mt-6 rounded-xl border border-foreground/10 p-4 target:border-emerald-600 target:bg-emerald-50 dark:target:bg-emerald-900/20">
            <p className="mb-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {part.page !== null ? `Pàgina ${part.page}` : (part.section ?? "Sense secció")}
            </p>
            <p className="whitespace-pre-line text-sm leading-relaxed">{part.text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
