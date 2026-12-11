import { and, asc, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { getDb, schema } from "@/db";
import type { PlanAdvice } from "@/db/schema";
import { generateJson, getAiConfig } from "@/lib/ai";
import { buildSchedule, daysBetween, todayInCatalonia, type Schedule } from "@/lib/planner";

const { studyPlans, planSessions, topics, subjects, concepts, topicSources, chunks } = schema;

export type PlanTopicInfo = {
  id: number;
  code: string;
  title: string;
  summary: string | null;
  subject: string;
  concepts: number;
  chars: number;
};

/** Top-level topics in syllabus order, with their size (material length and concept count). */
export async function loadPlanTopics(): Promise<PlanTopicInfo[]> {
  const db = getDb();
  const sub = alias(topics, "sub");
  const rows = await db
    .select({
      id: topics.id,
      code: topics.code,
      title: topics.title,
      summary: topics.summary,
      subject: subjects.title,
      concepts: sql<number>`count(${concepts.id})::int`,
    })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .leftJoin(sub, eq(sub.parentId, topics.id))
    .leftJoin(concepts, eq(concepts.topicId, sub.id))
    .where(isNull(topics.parentId))
    .groupBy(topics.id, subjects.id)
    .orderBy(asc(subjects.ordinal), asc(topics.ordinal));

  const sizes = await db
    .select({ topicId: topicSources.topicId, chars: sql<number>`coalesce(sum(${chunks.charCount}), 0)::int` })
    .from(topicSources)
    .leftJoin(chunks, eq(chunks.documentId, topicSources.documentId))
    .where(eq(topicSources.role, "primary"))
    .groupBy(topicSources.topicId);
  const charsOf = new Map(sizes.map((s) => [s.topicId, s.chars]));

  return rows
    .filter((r): r is typeof r & { code: string } => r.code !== null)
    .map((r) => ({ ...r, chars: charsOf.get(r.id) ?? 0 }));
}

/** Study weight: grows with the material, damped so huge topics don't swallow the plan. */
function baseWeight(t: PlanTopicInfo, median: number): number {
  return Math.sqrt(t.chars > 0 ? t.chars : median);
}

const PRIORITY_FACTOR = { alta: 1.4, normal: 1, baixa: 0.7 } as const;

/** Orders and weighs topics: AI order and priorities when available, syllabus order otherwise. */
function weighTopics(all: PlanTopicInfo[], order: string[], advice: PlanAdvice | null) {
  const sorted = [...all.map((t) => t.chars).filter((c) => c > 0)].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 1;
  const priority = new Map(advice?.topics.map((t) => [t.code, t.priority]) ?? []);
  const pos = new Map(order.map((code, i) => [code, i]));
  return [...all]
    .sort((a, b) => (pos.get(a.code) ?? 999) - (pos.get(b.code) ?? 999))
    .map((t) => ({ id: t.id, code: t.code, weight: baseWeight(t, median) * PRIORITY_FACTOR[priority.get(t.code) ?? "normal"] }));
}

export type Plan = typeof studyPlans.$inferSelect;
export type PlanSession = typeof planSessions.$inferSelect;

export async function getActivePlan(): Promise<Plan | null> {
  const [plan] = await getDb().select().from(studyPlans).orderBy(desc(studyPlans.id)).limit(1);
  return plan ?? null;
}

export async function getPlanSessions(planId: number) {
  return getDb()
    .select({
      id: planSessions.id,
      day: planSessions.day,
      kind: planSessions.kind,
      minutes: planSessions.minutes,
      done: planSessions.done,
      topicId: planSessions.topicId,
      code: topics.code,
      title: topics.title,
    })
    .from(planSessions)
    .leftJoin(topics, eq(topics.id, planSessions.topicId))
    .where(eq(planSessions.planId, planId))
    .orderBy(asc(planSessions.day), asc(planSessions.ordinal));
}

export type PlanParams = { examDate: string; hoursPerWeek: number; studyDays: number[] };

/**
 * Creates a new plan from today. When `useAi` and Claude is linked, the AI decides
 * order and priorities and writes the advice; the dates are always computed by rules.
 */
export async function createPlan(
  params: PlanParams,
  useAi: boolean,
): Promise<{ schedule: Schedule; aiError: string | null }> {
  const db = getDb();
  const start = todayInCatalonia();
  const all = await loadPlanTopics();

  let advice: PlanAdvice | null = null;
  let aiModel: string | null = null;
  let aiError: string | null = null;
  if (useAi) {
    const result = await askAiForAdvice(params, start, all);
    if ("error" in result) aiError = result.error;
    else ({ advice, model: aiModel } = result);
  }

  const order = advice ? advice.topics.map((t) => t.code) : all.map((t) => t.code);
  const schedule = buildSchedule({ from: start, ...params, topics: weighTopics(all, order, advice) });

  const [plan] = await db
    .insert(studyPlans)
    .values({
      startDate: start,
      examDate: params.examDate,
      hoursPerWeek: params.hoursPerWeek,
      studyDays: params.studyDays,
      topicOrder: order,
      advice,
      aiModel,
      aiGeneratedAt: advice ? new Date() : null,
    })
    .returning({ id: studyPlans.id });
  // Only the latest plan is kept.
  await db.delete(studyPlans).where(sql`${studyPlans.id} <> ${plan.id}`);
  await insertSessions(plan.id, schedule);
  return { schedule, aiError };
}

/**
 * Re-spreads what is still pending from today on, keeping finished sessions.
 * Topics already studied drop out; half-studied ones keep only the time left.
 */
export async function replanFromToday(planId: number, params?: PlanParams): Promise<Schedule> {
  const db = getDb();
  const [plan] = await db.select().from(studyPlans).where(eq(studyPlans.id, planId));
  const today = todayInCatalonia();
  const p = params ?? { examDate: plan.examDate, hoursPerWeek: plan.hoursPerWeek, studyDays: plan.studyDays };

  const sessions = await db.select().from(planSessions).where(eq(planSessions.planId, planId));
  const studied = new Map<number, { planned: number; done: number }>();
  for (const s of sessions) {
    if (s.kind !== "study" || s.topicId === null) continue;
    const e = studied.get(s.topicId) ?? { planned: 0, done: 0 };
    e.planned += s.minutes;
    if (s.done) e.done += s.minutes;
    studied.set(s.topicId, e);
  }

  const all = await loadPlanTopics();
  const weighted = weighTopics(all, plan.topicOrder, plan.advice)
    .map((t) => {
      const e = studied.get(t.id);
      const leftShare = e && e.planned > 0 ? Math.max(0, 1 - e.done / e.planned) : 1;
      return { ...t, weight: t.weight * leftShare };
    })
    .filter((t) => t.weight > 0.05);

  const schedule = buildSchedule({ from: today, ...p, topics: weighted });
  // Keep what is done; drop pending sessions (past ones were missed and are re-planned).
  await db.delete(planSessions).where(and(eq(planSessions.planId, planId), eq(planSessions.done, false)));
  await db
    .update(studyPlans)
    .set({ ...p, updatedAt: new Date() })
    .where(eq(studyPlans.id, planId));
  await insertSessions(planId, schedule, today);
  return schedule;
}

async function insertSessions(planId: number, schedule: Schedule, from?: string) {
  const db = getDb();
  let ordinal = 0;
  if (from) {
    // Continue numbering after sessions kept on or after `from`.
    const [{ max }] = await db
      .select({ max: sql<number>`coalesce(max(${planSessions.ordinal}), 0)::int` })
      .from(planSessions)
      .where(and(eq(planSessions.planId, planId), gte(planSessions.day, from)));
    ordinal = max + 1;
  }
  const rows = schedule.sessions.map((s) => ({ planId, ...s, ordinal: ordinal++ }));
  for (let i = 0; i < rows.length; i += 500) await db.insert(planSessions).values(rows.slice(i, i + 500));
}

export async function setSessionDone(id: number, done: boolean): Promise<void> {
  await getDb().update(planSessions).set({ done }).where(eq(planSessions.id, id));
}

/** Subtopics of the given topics, for the "today" view. */
export async function subtopicsOf(topicIds: number[]) {
  if (!topicIds.length) return [];
  return getDb()
    .select({ id: topics.id, parentId: topics.parentId, title: topics.title })
    .from(topics)
    .where(inArray(topics.parentId, topicIds))
    .orderBy(asc(topics.ordinal));
}

// ---------------------------------------------------------------------------
// AI review

const AdviceSchema = z.object({
  overview: z.string(),
  tips: z.array(z.string()),
  topics: z.array(
    z.object({
      code: z.string(),
      priority: z.enum(["alta", "normal", "baixa"]),
      reason: z.string(),
    }),
  ),
});

const SYSTEM = `Ets el preparador d'un alumne que s'examina de l'oposició d'Agents Rurals de la Generalitat de Catalunya (escala bàsica).
Has de dissenyar l'estratègia del seu pla d'estudi. Un programa ja reparteix els dies automàticament segons l'ordre i la prioritat que tu decideixis; tu no posis dates.

Decideix:
- L'ordre d'estudi de TOTS els temes (cada codi exactament una vegada). Agrupa temes relacionats perquè uns ajudin a entendre els altres (per exemple, la base jurídica abans dels temes que l'apliquen). Els psicotècnics i les ACTIC es poden intercalar.
- La prioritat de cada tema (alta, normal o baixa) segons el pes que té habitualment a l'examen i la seva dificultat. Alta = més temps; baixa = menys.
- Una raó curta per a cada tema (una frase).
- Un resum de l'estratègia (4-8 frases), adaptat al temps que queda.
- Entre 3 i 6 consells pràctics.

Escriu en català, de tu a l'alumne, clar i concret.`;

async function askAiForAdvice(
  params: PlanParams,
  start: string,
  all: PlanTopicInfo[],
): Promise<{ advice: PlanAdvice; model: string } | { error: string }> {
  const config = await getAiConfig();
  if (!config.source) return { error: "Claude no està enllaçat: el pla s'ha fet només amb les regles." };

  const list = all
    .map((t) => {
      const summary = t.summary ? ` — ${t.summary.slice(0, 220)}` : "";
      return `- ${t.code} [${t.subject}] ${t.title} (${Math.round(t.chars / 1000)}k caràcters, ${t.concepts} conceptes)${summary}`;
    })
    .join("\n");
  const weeks = Math.max(0, Math.round(daysBetween(start, params.examDate) / 7));
  const request = `Avui és ${start}. L'examen és el ${params.examDate} (unes ${weeks} setmanes).
L'alumne pot estudiar ${params.hoursPerWeek} hores per setmana, ${params.studyDays.length} dies a la setmana.
Les últimes setmanes es reserven per a repàs i simulacres.

Temes:
${list}`;

  try {
    const result = await generateJson({
      model: config.contentModel,
      maxTokens: 12000,
      effort: "medium",
      system: SYSTEM,
      schema: AdviceSchema,
      prompt: request,
    });
    if (!result.ok) return { error: `${result.error} El pla s'ha fet només amb les regles.` };
    return { advice: normalizeAdvice(result.data, all), model: config.contentModel };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return { error: "La clau de Claude no és vàlida. Revisa-la a Configuració." };
    if (error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message)) {
      return { error: "El compte d'Anthropic no té saldo: el pla s'ha fet només amb les regles." };
    }
    if (error instanceof Anthropic.APIError) return { error: `Error de l'API d'Anthropic (${error.status ?? "?"}): el pla s'ha fet només amb les regles.` };
    return { error: "No s'ha pogut connectar amb Claude: el pla s'ha fet només amb les regles." };
  }
}

/** Keeps known codes once each, in the AI's order, and appends any topic it forgot. */
function normalizeAdvice(advice: PlanAdvice, all: PlanTopicInfo[]): PlanAdvice {
  const known = new Set(all.map((t) => t.code));
  const seen = new Set<string>();
  const list = advice.topics.filter((t) => known.has(t.code) && !seen.has(t.code) && seen.add(t.code));
  for (const t of all) if (!seen.has(t.code)) list.push({ code: t.code, priority: "normal", reason: "" });
  return { overview: advice.overview, tips: advice.tips, topics: list };
}
