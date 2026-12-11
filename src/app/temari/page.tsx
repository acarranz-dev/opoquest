import Link from "next/link";
import { connection } from "next/server";
import { asc, count, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, isDbConfigured, schema } from "@/db";
import { DbNotice } from "../material/db-notice";
import { StatusBadge } from "./status";

export const metadata = { title: "Temari — OpoQuest" };

export default async function TemariPage() {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;

  const { subjects, topics, concepts } = schema;
  const sub = alias(topics, "sub");
  const rows = await getDb()
    .select({
      id: topics.id,
      code: topics.code,
      title: topics.title,
      status: topics.status,
      subject: subjects.title,
      subjectOrd: subjects.ordinal,
      subtopics: sql<number>`count(distinct ${sub.id})::int`,
      concepts: count(concepts.id),
    })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .leftJoin(sub, eq(sub.parentId, topics.id))
    .leftJoin(concepts, eq(concepts.topicId, sub.id))
    .where(isNull(topics.parentId))
    .groupBy(topics.id, subjects.id)
    .orderBy(asc(subjects.ordinal), asc(topics.ordinal));

  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.subject, [...(groups.get(r.subject) ?? []), r]);
  const reviewed = rows.filter((r) => r.status === "reviewed").length;
  const proposed = rows.filter((r) => r.status === "proposed").length;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← OpoQuest
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Temari</h1>
        <p className="text-foreground/70">
          {rows.length} temes · {proposed} amb proposta de la IA · {reviewed} revisats. Revisa cada tema abans de generar
          preguntes: un temari mal dividit contamina els tests.
        </p>
      </header>
      {rows.length === 0 && (
        <p className="rounded-xl border border-foreground/10 p-5 text-foreground/70">
          Encara no hi ha temes. Executa <code className="font-mono">npm run estructura -- --seed</code>.
        </p>
      )}
      {[...groups].map(([subject, list]) => (
        <section key={subject} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{subject}</h2>
          <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {list.map((t) => (
              <li key={t.id}>
                <Link href={`/temari/${t.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-foreground/5">
                  <span className="w-16 shrink-0 font-mono text-xs text-foreground/60">{t.code}</span>
                  <span className="flex-1">{t.title}</span>
                  <span className="shrink-0 text-xs text-foreground/60">
                    {t.subtopics > 0 && `${t.subtopics} subtemes · ${t.concepts} conceptes`}
                  </span>
                  <StatusBadge status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
