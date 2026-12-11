"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { QuizQuestion } from "@/lib/exercises";
import { answerQuestion, reportQuestion } from "./actions";

const LETTERS = ["a", "b", "c", "d"];

/** Runs a test one question at a time: answer, see the explanation, next. */
export function Quiz({ questions, againLabel = "Fer un altre test" }: { questions: QuizQuestion[]; againLabel?: string }) {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [reported, setReported] = useState<Set<number>>(new Set());
  const [refreshing, startRefresh] = useTransition();
  const shownAt = useRef(0);
  // Starts the clock of each question when it is shown.
  useEffect(() => {
    shownAt.current = performance.now();
  }, [current]);

  if (!questions.length) return null;
  const done = current >= questions.length;

  if (done) {
    const right = results.filter(Boolean).length;
    const pct = Math.round((right / questions.length) * 100);
    return (
      <section className="flex flex-col gap-4 rounded-2xl border border-foreground/10 p-6">
        <h2 className="text-2xl font-bold">
          {right} de {questions.length} encerts · {pct} %
        </h2>
        <p className="text-foreground/70">
          {pct >= 70
            ? "Molt bé! Les que has fallat queden a «Els meus errors» i tornaran a sortir."
            : "Cal repassar-ho. Les que has fallat queden a «Els meus errors»: pregunta-les al tutor o torna-les a fer."}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => startRefresh(() => router.refresh())}
            className="rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {refreshing ? "Preparant…" : againLabel}
          </button>
          <Link
            href="/errors"
            className="rounded-full border border-emerald-700 px-5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
          >
            Els meus errors
          </Link>
        </div>
      </section>
    );
  }

  const q = questions[current];
  const answered = chosen !== null;

  async function choose(index: number, at: number) {
    if (answered) return;
    setChosen(index);
    const correct = index === q.answer;
    setResults((r) => [...r, correct]);
    await answerQuestion(q.id, index, at - shownAt.current);
  }

  function next() {
    setChosen(null);
    shownAt.current = performance.now();
    setCurrent((c) => c + 1);
  }

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-foreground/10 p-6">
      <div className="flex items-center justify-between gap-3 text-sm text-foreground/60">
        <span>
          Pregunta {current + 1} de {questions.length}
          {q.topicCode && <span className="ml-2 font-mono text-xs">{q.topicCode}</span>}
        </span>
        {q.failCount >= 2 ? (
          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/50 dark:text-red-300">
            Fallada {q.failCount} vegades
          </span>
        ) : q.failCount === 1 ? (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
            Fallada l&apos;última vegada
          </span>
        ) : null}
      </div>
      <h2 className="text-lg font-semibold leading-snug">{q.question}</h2>
      <ul className="flex flex-col gap-2">
        {q.options.map((o, i) => {
          const isRight = o.index === q.answer;
          const isChosen = o.index === chosen;
          const style = !answered
            ? "border-foreground/20 hover:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
            : isRight
              ? "border-emerald-700 bg-emerald-50 dark:bg-emerald-900/30"
              : isChosen
                ? "border-red-600 bg-red-50 dark:bg-red-900/30"
                : "border-foreground/10 opacity-60";
          return (
            <li key={o.index}>
              <button
                type="button"
                disabled={answered}
                onClick={(e) => choose(o.index, e.timeStamp)}
                className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left ${style}`}
              >
                <span className="font-mono text-sm text-foreground/60">{LETTERS[i]})</span>
                <span className="flex-1">{o.text}</span>
                {answered && isRight && <span aria-label="correcta">✓</span>}
                {answered && isChosen && !isRight && <span aria-label="incorrecta">✗</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <div className="flex flex-col gap-3">
          <p
            className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
              chosen === q.answer
                ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
                : "bg-red-50 text-red-900 dark:bg-red-900/30 dark:text-red-200"
            }`}
          >
            <strong>{chosen === q.answer ? "Correcte. " : "Incorrecte. "}</strong>
            {q.explanation}
            {q.source && (
              <>
                {" "}
                <Link href={`/material/${q.source.documentId}`} target="_blank" className="underline">
                  (font: {q.source.label})
                </Link>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={reported.has(q.id)}
              onClick={async () => {
                setReported((s) => new Set(s).add(q.id));
                await reportQuestion(q.id);
              }}
              className="text-xs text-foreground/50 hover:text-red-700 hover:underline disabled:no-underline"
            >
              {reported.has(q.id) ? "Pregunta reportada: no tornarà a sortir" : "Aquesta pregunta està malament"}
            </button>
            <button
              type="button"
              onClick={next}
              className="rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {current + 1 < questions.length ? "Següent →" : "Veure el resultat"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
