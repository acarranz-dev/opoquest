import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, isDbConfigured, schema } from "@/db";
import { buildErrorsTest, buildTopicTest, topicTestStats } from "@/lib/exercises";
import { DbNotice } from "../../material/db-notice";
import { GenerateButton } from "../generate-button";
import { Quiz } from "../quiz";

export const metadata = { title: "Test del tema — OpoQuest" };
/** Generating a batch of questions can take a couple of minutes. */
export const maxDuration = 300;

export default async function TopicTestPage({ params, searchParams }: PageProps<"/tests/[id]">) {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const onlyErrors = (await searchParams).errors === "1";

  const { topics } = schema;
  const [topic] = await getDb()
    .select({ id: topics.id, code: topics.code, title: topics.title })
    .from(topics)
    .where(and(eq(topics.id, id), isNull(topics.parentId)));
  if (!topic) notFound();

  const stats = (await topicTestStats()).get(id);
  const questions = onlyErrors ? await buildErrorsTest(id) : await buildTopicTest(id);
  const pct = stats && stats.answered ? Math.round((stats.correct / stats.answered) * 100) : null;
  const tab = "rounded-full px-4 py-1.5 text-sm font-medium";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/tests" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← Tests
        </Link>
        <span className="font-mono text-sm text-foreground/60">{topic.code}</span>
        <h1 className="text-2xl font-bold tracking-tight">{topic.title}</h1>
        <p className="text-sm text-foreground/70">
          {stats ? `${stats.questions} preguntes al banc` : "Encara no hi ha preguntes"}
          {pct !== null && ` · ${stats!.answered} respostes · ${pct} % encerts`}
          {stats && stats.errors > 0 && ` · ${stats.errors} errors pendents (${stats.recurrent} recurrents)`}
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href={`/temari/${id}`} className="text-emerald-700 hover:underline dark:text-emerald-400">
            Veure el tema
          </Link>
        </div>
      </header>

      {stats && (
        <nav className="flex gap-2">
          <Link
            href={`/tests/${id}`}
            className={`${tab} ${!onlyErrors ? "bg-emerald-700 text-white" : "border border-foreground/20 hover:bg-foreground/5"}`}
          >
            Test del tema
          </Link>
          <Link
            href={`/tests/${id}?errors=1`}
            className={`${tab} ${onlyErrors ? "bg-red-700 text-white" : "border border-foreground/20 hover:bg-foreground/5"}`}
          >
            Només els meus errors{stats.errors > 0 && ` (${stats.errors})`}
          </Link>
        </nav>
      )}

      {questions.length > 0 ? (
        <Quiz key={questions.map((q) => q.id).join("-")} questions={questions} />
      ) : (
        <p className="rounded-xl border border-foreground/10 p-5 text-foreground/70">
          {onlyErrors
            ? "No tens cap error pendent en aquest tema. 👏"
            : "Aquest tema encara no té preguntes. Genera'n amb Claude i comença."}
        </p>
      )}

      {!onlyErrors && (
        <section className="flex flex-col gap-2 border-t border-foreground/10 pt-6">
          <p className="text-sm text-foreground/60">
            Cada vegada Claude llegeix una part diferent dels apunts del tema i hi afegeix preguntes noves.
          </p>
          <GenerateButton topicId={id} first={!stats} />
        </section>
      )}
    </main>
  );
}
