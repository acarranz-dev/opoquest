import Link from "next/link";
import { connection } from "next/server";
import { asc, eq, isNull } from "drizzle-orm";
import { getDb, isDbConfigured, schema } from "@/db";
import { topicTestStats } from "@/lib/exercises";
import { DbNotice } from "../material/db-notice";

export const metadata = { title: "Tests — OpoQuest" };

export default async function TestsPage() {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;

  const { subjects, topics } = schema;
  const rows = await getDb()
    .select({ id: topics.id, code: topics.code, title: topics.title, subject: subjects.title })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(isNull(topics.parentId))
    .orderBy(asc(subjects.ordinal), asc(topics.ordinal));
  const stats = await topicTestStats();

  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.subject, [...(groups.get(r.subject) ?? []), r]);
  let errors = 0;
  let recurrent = 0;
  for (const s of stats.values()) {
    errors += s.errors;
    recurrent += s.recurrent;
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← OpoQuest
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Tests per tema</h1>
        <p className="text-foreground/70">
          Tria un tema. Claude prepara les preguntes a partir dels apunts i cada resposta queda guardada: el que falles
          torna a sortir fins que ho dominis.
        </p>
        {errors > 0 && (
          <Link
            href="/errors"
            className="w-fit rounded-full bg-red-700 px-5 py-2 text-sm font-semibold text-white hover:bg-red-800"
          >
            Els meus errors: {errors}
            {recurrent > 0 && ` (${recurrent} recurrents)`} →
          </Link>
        )}
      </header>
      {[...groups].map(([subject, list]) => (
        <section key={subject} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{subject}</h2>
          <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {list.map((t) => {
              const s = stats.get(t.id);
              const pct = s && s.answered ? Math.round((s.correct / s.answered) * 100) : null;
              return (
                <li key={t.id}>
                  <Link href={`/tests/${t.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-foreground/5">
                    <span className="w-16 shrink-0 font-mono text-xs text-foreground/60">{t.code}</span>
                    <span className="flex-1">{t.title}</span>
                    <span className="shrink-0 text-xs text-foreground/60">
                      {s ? `${s.questions} preguntes` : "sense preguntes"}
                      {pct !== null && ` · ${pct} % encerts`}
                    </span>
                    {s && s.errors > 0 && (
                      <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/50 dark:text-red-300">
                        {s.errors} errors
                      </span>
                    )}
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
