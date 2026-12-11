import Link from "next/link";
import { Suspense } from "react";
import { ClaudeGate } from "./claude-gate";

type Unit = {
  title: string;
  detail: string;
  topics: string;
};

const UNITS: Unit[] = [
  {
    title: "Part general",
    detail: "Introducció al dret, Constitució i Estatut, Generalitat, procediment administratiu i funció pública.",
    topics: "Temes 0–4",
  },
  {
    title: "Part específica",
    detail: "Cos d'Agents Rurals, policia judicial, caça, pesca, fauna, incendis, forests, protecció civil…",
    topics: "Temes 1–21",
  },
  {
    title: "ACTIC",
    detail: "Competències digitals: manuals, apunts i qüestionaris d'aprenentatge.",
    topics: "8 mòduls",
  },
  {
    title: "Psicotècnics",
    detail: "Aptituds verbals, numèriques, de memòria, de raonament i administratives.",
    topics: "5 aptituds",
  },
  {
    title: "Exàmens reals",
    detail: "Convocatòries 01/24, 01/20 i 02/09 amb les plantilles de correcció.",
    topics: "3 convocatòries",
  },
];

const COMING = ["Professor virtual", "Xat per dubtes", "Simulacres d'examen"];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-14 px-6 py-16 sm:py-24">
      <Suspense fallback={null}>
        <ClaudeGate />
      </Suspense>
      <header className="flex flex-col gap-5">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
          Oposició · Agents Rurals de Catalunya
        </p>
        <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">OpoQuest</h1>
        <p className="max-w-2xl text-lg leading-relaxed text-foreground/75">
          Tot el temari ordenat per unitats i un assistent que farà de professor: t&apos;explica, et
          resol dubtes i et posa a prova.
        </p>
        <Link
          href="/pla"
          className="w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          El meu pla d&apos;estudi →
        </Link>
        <Link
          href="/tests"
          className="w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Tests per tema →
        </Link>
        <Link
          href="/errors"
          className="w-fit rounded-full border border-red-700 px-5 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-900/30"
        >
          Els meus errors →
        </Link>
        <Link
          href="/material"
          className="w-fit rounded-full border border-emerald-700 px-5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
        >
          Veure el material carregat →
        </Link>
        <Link
          href="/temari"
          className="w-fit rounded-full border border-emerald-700 px-5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
        >
          Revisar el temari →
        </Link>
        <Link href="/configuracio" className="w-fit text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ⚙️ Configuració (enllaçar amb Claude)
        </Link>
      </header>

      <section aria-labelledby="units" className="flex flex-col gap-5">
        <h2 id="units" className="text-xl font-semibold">
          Unitats d&apos;estudi
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {UNITS.map((unit) => (
            <li
              key={unit.title}
              className="flex flex-col gap-2 rounded-2xl border border-foreground/10 bg-white/60 p-5 dark:bg-white/5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold">{unit.title}</h3>
                <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                  {unit.topics}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-foreground/70">{unit.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="coming" className="flex flex-col gap-4">
        <h2 id="coming" className="text-xl font-semibold">
          Properament
        </h2>
        <ul className="flex flex-wrap gap-2">
          {COMING.map((item) => (
            <li
              key={item}
              className="rounded-full border border-dashed border-foreground/25 px-4 py-1.5 text-sm text-foreground/70"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
