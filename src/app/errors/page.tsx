import Link from "next/link";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { buildErrorsTest, loadErrors } from "@/lib/exercises";
import { DbNotice } from "../material/db-notice";
import { Quiz } from "../tests/quiz";

export const metadata = { title: "Els meus errors — OpoQuest" };

const LETTERS = ["a", "b", "c", "d"];

export default async function ErrorsPage({ searchParams }: PageProps<"/errors">) {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;
  const testMode = (await searchParams).test === "1";

  if (testMode) {
    const questions = await buildErrorsTest();
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-12">
        <header className="flex flex-col gap-2">
          <Link href="/errors" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
            ← Els meus errors
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Test dels meus errors</h1>
          <p className="text-sm text-foreground/70">
            Primer les preguntes que has fallat més vegades. Si l&apos;encertes, surt de la llista d&apos;errors.
          </p>
        </header>
        {questions.length ? (
          <Quiz key={questions.map((q) => q.id).join("-")} questions={questions} againLabel="Un altre test d'errors" />
        ) : (
          <p className="rounded-xl border border-foreground/10 p-5 text-foreground/70">No tens cap error pendent. 👏</p>
        )}
      </main>
    );
  }

  const errors = await loadErrors();
  const recurrent = errors.filter((e) => e.failCount >= 2).length;
  const byTopic = new Map<string, typeof errors>();
  for (const e of errors) {
    const key = `${e.topicCode} — ${e.topicTitle}`;
    byTopic.set(key, [...(byTopic.get(key) ?? []), e]);
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← OpoQuest
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Els meus errors</h1>
        <p className="text-foreground/70">
          {errors.length
            ? `${errors.length} preguntes fallades l'última vegada · ${recurrent} recurrents (fallades 2 o més vegades).`
            : "No tens cap error pendent. Fes tests i aquí apareixerà el que falles."}
        </p>
        <div className="flex flex-wrap gap-3">
          {errors.length > 0 && (
            <Link
              href="/errors?test=1"
              className="w-fit rounded-full bg-red-700 px-5 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              Fer un test només amb els meus errors →
            </Link>
          )}
          <Link
            href="/tests"
            className="w-fit rounded-full border border-emerald-700 px-5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
          >
            Tests per tema
          </Link>
        </div>
      </header>

      {[...byTopic].map(([topic, list]) => (
        <section key={topic} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">{topic}</h2>
            <Link
              href={`/tests/${list[0].topicId}?errors=1`}
              className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Test d&apos;errors d&apos;aquest tema →
            </Link>
          </div>
          <ul className="flex flex-col gap-3">
            {list.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 rounded-xl border border-foreground/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium">{e.question}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      e.failCount >= 2
                        ? "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                    }`}
                  >
                    {e.failCount >= 2 ? `Recurrent · ${e.failCount} vegades` : "1 vegada"}
                  </span>
                </div>
                <ul className="flex flex-col gap-1 text-sm">
                  {e.options.map((o) => (
                    <li
                      key={o.index}
                      className={
                        o.index === e.answer
                          ? "font-medium text-emerald-800 dark:text-emerald-300"
                          : o.index === e.lastChosen
                            ? "text-red-700 line-through dark:text-red-400"
                            : "text-foreground/60"
                      }
                    >
                      {LETTERS[o.index]}) {o.text}
                      {o.index === e.answer && " ✓"}
                      {o.index === e.lastChosen && " (la teva resposta)"}
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-foreground/70">
                  {e.explanation}
                  {e.source && (
                    <>
                      {" "}
                      <Link href={`/material/${e.source.documentId}`} className="text-emerald-700 underline dark:text-emerald-400">
                        (font: {e.source.label})
                      </Link>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
