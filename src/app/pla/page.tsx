import Link from "next/link";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { getAiConfig } from "@/lib/ai";
import { requireClaude } from "@/lib/require-claude";
import { getActivePlan, getPlanSessions, subtopicsOf } from "@/lib/plan";
import { daysBetween, todayInCatalonia } from "@/lib/planner";
import { DbNotice } from "../material/db-notice";
import { replan, toggleSession } from "./actions";
import { NewPlanForm, UpdatePlanForm } from "./forms";

export const metadata = { title: "Pla d'estudi — OpoQuest" };
// The AI review can take up to a minute.
export const maxDuration = 300;

type Session = Awaited<ReturnType<typeof getPlanSessions>>[number];

const KIND = {
  study: { text: "Estudiar", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300" },
  review: { text: "Repassar", className: "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300" },
  mock: { text: "Simulacre", className: "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-300" },
} as const;

const PRIORITY = {
  alta: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
  normal: "bg-foreground/10 text-foreground/70",
  baixa: "bg-foreground/5 text-foreground/50",
} as const;

function formatDay(day: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat("ca-ES", { ...opts, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

function hours(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

/** Monday of the week a day belongs to. */
function weekOf(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() || 7) - 1));
  return d.toISOString().slice(0, 10);
}

function SessionRow({ s, subtopics }: { s: Session; subtopics?: string[] }) {
  const kind = KIND[s.kind];
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <form action={toggleSession.bind(null, s.id, !s.done)}>
        <button
          type="submit"
          aria-label={s.done ? "Marcar com a pendent" : "Marcar com a fet"}
          className={`mt-0.5 flex size-5 items-center justify-center rounded border text-xs ${
            s.done ? "border-emerald-700 bg-emerald-700 text-white" : "border-foreground/30 hover:border-emerald-700"
          }`}
        >
          {s.done ? "✓" : ""}
        </button>
      </form>
      <div className={`flex flex-1 flex-col gap-1 ${s.done ? "opacity-50" : ""}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${kind.className}`}>{kind.text}</span>
          {s.topicId ? (
            <Link href={`/temari/${s.topicId}`} className={`hover:underline ${s.done ? "line-through" : ""}`}>
              <span className="font-mono text-xs text-foreground/60">{s.code}</span> {s.title}
            </Link>
          ) : (
            <span>Simulacre d&apos;examen amb temps real</span>
          )}
          <span className="text-xs text-foreground/60">{hours(s.minutes)}</span>
        </div>
        {subtopics && subtopics.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-foreground/70">
            {subtopics.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export default async function PlaPage() {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;
  await requireClaude();

  const [plan, ai] = await Promise.all([getActivePlan(), getAiConfig()]);
  const today = todayInCatalonia();
  const aiLinked = ai.source !== null;

  const header = (
    <header className="flex flex-col gap-2">
      <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
        ← OpoQuest
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">Pla d&apos;estudi</h1>
    </header>
  );

  if (!plan) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
        {header}
        <p className="text-foreground/70">
          Digues quan és l&apos;examen i quant temps hi pots dedicar. Repartirem tot el temari fins a l&apos;examen,
          deixant les últimes setmanes per repassar i fer simulacres. Cada dia veuràs què et toca.
        </p>
        <section className="rounded-2xl border border-foreground/10 p-5">
          <NewPlanForm
            defaults={{ examDate: "", hoursPerWeek: 15, studyDays: [1, 2, 3, 4, 5] }}
            minDate={today}
            aiLinked={aiLinked}
            replacing={false}
          />
        </section>
      </main>
    );
  }

  const sessions = await getPlanSessions(plan.id);
  const todays = sessions.filter((s) => s.day === today);
  const next = todays.length ? null : sessions.find((s) => s.day > today && !s.done)?.day;
  const shown = todays.length ? todays : next ? sessions.filter((s) => s.day === next) : [];
  const missed = sessions.filter((s) => s.day < today && !s.done).length;

  const subs = await subtopicsOf(shown.flatMap((s) => (s.kind === "study" && s.topicId ? [s.topicId] : [])));
  const subsOf = (topicId: number | null) => subs.filter((t) => t.parentId === topicId).map((t) => t.title);

  const study = sessions.filter((s) => s.kind === "study");
  const studyDone = study.filter((s) => s.done).reduce((n, s) => n + s.minutes, 0);
  const studyTotal = study.reduce((n, s) => n + s.minutes, 0) || 1;
  const progress = Math.round((studyDone / studyTotal) * 100);
  const daysLeft = daysBetween(today, plan.examDate);

  const weeks = new Map<string, Map<string, Session[]>>();
  for (const s of sessions) {
    const w = weeks.get(weekOf(s.day)) ?? new Map<string, Session[]>();
    w.set(s.day, [...(w.get(s.day) ?? []), s]);
    weeks.set(weekOf(s.day), w);
  }
  const thisWeek = weekOf(today);
  const priorityOf = new Map(plan.advice?.topics.map((t) => [t.code, t]) ?? []);
  const defaults = { examDate: plan.examDate, hoursPerWeek: plan.hoursPerWeek, studyDays: plan.studyDays };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      {header}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-foreground/10 p-4">
          <p className="text-3xl font-bold">{Math.max(0, daysLeft)}</p>
          <p className="text-sm text-foreground/70">dies per a l&apos;examen ({formatDay(plan.examDate, { day: "numeric", month: "long", year: "numeric" })})</p>
        </div>
        <div className="rounded-2xl border border-foreground/10 p-4">
          <p className="text-3xl font-bold">{progress}%</p>
          <p className="text-sm text-foreground/70">del temari estudiat</p>
        </div>
        <div className="rounded-2xl border border-foreground/10 p-4">
          <p className="text-3xl font-bold">{plan.hoursPerWeek} h</p>
          <p className="text-sm text-foreground/70">per setmana</p>
        </div>
      </section>

      {missed > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-950/40">
          <p>
            Tens {missed} {missed === 1 ? "sessió endarrerida" : "sessions endarrerides"}. Pots reorganitzar el pla perquè
            el que falta es reparteixi des d&apos;avui.
          </p>
          <form action={replan}>
            <button type="submit" className="rounded-full border border-amber-700 px-4 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200">
              Reorganitzar des d&apos;avui
            </button>
          </form>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">
          {todays.length ? "Avui" : next ? `Avui no toca estudiar. Proper dia: ${formatDay(next)}` : "No queda res pendent"}
        </h2>
        {shown.length > 0 && (
          <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {shown.map((s) => (
              <SessionRow key={s.id} s={s} subtopics={subsOf(s.topicId)} />
            ))}
          </ul>
        )}
      </section>

      {plan.advice ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-5">
          <h2 className="text-xl font-semibold">L&apos;estratègia del teu preparador</h2>
          <p className="whitespace-pre-line leading-relaxed text-foreground/80">{plan.advice.overview}</p>
          {plan.advice.tips.length > 0 && (
            <ul className="list-disc pl-5 text-sm leading-relaxed text-foreground/80">
              {plan.advice.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <details className="text-sm">
            <summary className="cursor-pointer text-emerald-700 dark:text-emerald-400">Ordre i prioritat dels temes</summary>
            <ol className="mt-2 flex flex-col gap-1.5">
              {plan.advice.topics.map((t, i) => (
                <li key={t.code} className="flex gap-2">
                  <span className="w-6 shrink-0 text-right text-foreground/50">{i + 1}.</span>
                  <span className="w-16 shrink-0 font-mono text-xs leading-5 text-foreground/60">{t.code}</span>
                  <span className={`h-fit shrink-0 rounded-full px-2 text-xs leading-5 ${PRIORITY[t.priority]}`}>{t.priority}</span>
                  <span className="text-foreground/75">{t.reason}</span>
                </li>
              ))}
            </ol>
          </details>
          {plan.aiModel && <p className="text-xs text-foreground/50">Fet amb {plan.aiModel}.</p>}
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed border-foreground/20 p-4 text-sm text-foreground/70">
          Aquest pla segueix l&apos;ordre del temari. Si{" "}
          <Link href="/configuracio" className="text-emerald-700 underline dark:text-emerald-400">
            enllaces Claude
          </Link>{" "}
          i fas un pla nou, la IA decidirà l&apos;ordre i la prioritat de cada tema i t&apos;explicarà l&apos;estratègia.
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Calendari</h2>
        {[...weeks].map(([week, days]) => {
          const all = [...days.values()].flat();
          const done = all.filter((s) => s.done).length;
          return (
            <details key={week} open={week === thisWeek} className="rounded-xl border border-foreground/10">
              <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                <span className="font-medium">Setmana del {formatDay(week, { day: "numeric", month: "long" })}</span>
                <span className="text-xs text-foreground/60">
                  {done}/{all.length} fet
                </span>
              </summary>
              <div className="flex flex-col gap-3 px-4 pb-4">
                {[...days].map(([day, list]) => (
                  <div key={day} className="flex flex-col gap-1">
                    <p className={`text-sm font-medium ${day === today ? "text-emerald-700 dark:text-emerald-400" : "text-foreground/70"}`}>
                      {formatDay(day)}
                      {day === today && " · avui"}
                    </p>
                    <ul className="flex flex-wrap gap-1.5">
                      {list.map((s) => {
                        const prio = s.code ? priorityOf.get(s.code)?.priority : undefined;
                        return (
                          <li
                            key={s.id}
                            title={s.title ?? "Simulacre"}
                            className={`rounded-full px-2.5 py-0.5 text-xs ${KIND[s.kind].className} ${s.done ? "line-through opacity-50" : ""}`}
                          >
                            {s.code ?? "Simulacre"} · {hours(s.minutes)}
                            {prio === "alta" && " ★"}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <details className="rounded-2xl border border-foreground/10 p-5">
          <summary className="cursor-pointer font-semibold">Canviar la data, les hores o els dies</summary>
          <p className="mt-2 mb-4 text-sm text-foreground/70">Es manté el que ja has fet i es reparteix la resta des d&apos;avui.</p>
          <UpdatePlanForm defaults={defaults} minDate={today} />
        </details>
        <details className="rounded-2xl border border-foreground/10 p-5">
          <summary className="cursor-pointer font-semibold">Fer un pla nou des de zero</summary>
          <p className="mt-2 mb-4 text-sm text-foreground/70">
            Torna a començar (també per demanar a la IA que revisi l&apos;ordre i les prioritats).
          </p>
          <NewPlanForm defaults={defaults} minDate={today} aiLinked={aiLinked} replacing />
        </details>
      </section>
    </main>
  );
}
