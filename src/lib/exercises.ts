import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { generateJson, getAiConfig } from "@/lib/ai";

const { exercises, attempts, topics, topicSources, chunks, documents, concepts } = schema;

/** Characters of material sent per generation: enough for 10 good questions, small enough to stay fast. */
const WINDOW_CHARS = 40_000;
export const QUESTIONS_PER_BATCH = 10;
export const QUESTIONS_PER_TEST = 10;

const SYSTEM = `Ets un preparador expert de l'oposició d'Agents Rurals de la Generalitat de Catalunya (escala bàsica).
Escrius preguntes tipus test com les de l'examen oficial a partir del material d'un tema.

Regles:
- Fes servir NOMÉS el material proporcionat. Cada resposta correcta ha d'estar recolzada per un fragment concret.
- Escriu en català, amb enunciats clars i sense ambigüitats.
- 4 opcions per pregunta i una sola correcta. Les incorrectes han de ser plausibles (xifres, terminis, òrgans o conceptes propers), mai absurdes.
- Evita "totes les anteriors", "cap de les anteriors" i preguntes de memòria trivial sobre títols.
- Prioritza el que es pregunta a l'examen: terminis, xifres, competències, òrgans, requisits, classificacions, definicions i infraccions.
- Reparteix la posició de la resposta correcta entre les 4 opcions.
- L'explicació diu per què la correcta ho és (amb la dada del material) i, si cal, per què una incorrecta temptadora no ho és. Màxim 3 frases.
- Abans de respondre, revisa que cada pregunta tingui una única resposta correcta segons el material.`;

const BatchSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string().min(5),
      options: z.array(z.string().min(1)).length(4),
      answer: z.number().int().min(0).max(3).describe("índex (0-3) de l'opció correcta"),
      explanation: z.string().min(5),
      fragment: z.number().int().describe("id del fragment que justifica la resposta"),
      concepts: z.array(z.number().int()).describe("ids dels conceptes que avalua (buit si no n'hi ha)"),
    }),
  ),
});

type Part = { id: number; page: number | null; section: string | null; text: string; path: string };

async function topicParts(topicId: number): Promise<Part[]> {
  const db = getDb();
  const sources = await db
    .select({ documentId: topicSources.documentId })
    .from(topicSources)
    .where(and(eq(topicSources.topicId, topicId), eq(topicSources.role, "primary")));
  if (!sources.length) return [];
  return db
    .select({ id: chunks.id, page: chunks.page, section: chunks.section, text: chunks.text, path: documents.path })
    .from(chunks)
    .innerJoin(documents, eq(documents.id, chunks.documentId))
    .where(inArray(chunks.documentId, sources.map((s) => s.documentId)))
    .orderBy(asc(documents.path), asc(chunks.ordinal));
}

/**
 * Picks the slice of material for the next batch: starts at the first fragment
 * no question cites yet, so successive batches walk through the whole topic.
 * When everything has questions, starts at a random place.
 */
function pickWindow(parts: Part[], used: Set<number>): Part[] {
  let start = parts.findIndex((p) => !used.has(p.id));
  if (start < 0) start = Math.floor(Math.random() * parts.length);
  const out: Part[] = [];
  let size = 0;
  for (let i = start; i < parts.length && size < WINDOW_CHARS; i++) {
    out.push(parts[i]);
    size += parts[i].text.length;
  }
  // Near the end of the topic: complete the window from the beginning.
  for (let i = 0; i < start && size < WINDOW_CHARS; i++) {
    out.push(parts[i]);
    size += parts[i].text.length;
  }
  return out;
}

function formatParts(parts: Part[]): string {
  return parts
    .map((p) => {
      const where = p.page !== null ? `pàg. ${p.page}` : (p.section ?? "");
      const doc = p.path.slice(p.path.lastIndexOf("/") + 1);
      return `<fragment id="${p.id}" document="${doc}" lloc="${where}">\n${p.text}\n</fragment>`;
    })
    .join("\n");
}

/** Asks the AI for a new batch of questions of a top-level topic and stores them. */
export async function generateExercises(topicId: number): Promise<{ ok: true; created: number } | { ok: false; error: string }> {
  const db = getDb();
  const [topic] = await db.select().from(topics).where(and(eq(topics.id, topicId), isNull(topics.parentId)));
  if (!topic) return { ok: false, error: "Aquest tema no existeix." };

  const parts = await topicParts(topicId);
  if (!parts.length) return { ok: false, error: "Aquest tema no té apunts amb text per fer preguntes." };

  const existing = await db
    .select({ question: exercises.question, sourceChunkId: exercises.sourceChunkId })
    .from(exercises)
    .where(eq(exercises.topicId, topicId));
  const used = new Set(existing.map((e) => e.sourceChunkId).filter((id): id is number => id !== null));
  const window = pickWindow(parts, used);
  const windowIds = new Set(window.map((p) => p.id));

  // Concepts of the topic whose sources fall in this slice, so questions can be tagged with them.
  const subIds = (await db.select({ id: topics.id }).from(topics).where(eq(topics.parentId, topicId))).map((r) => r.id);
  const topicConcepts = subIds.length
    ? await db
        .select({ id: concepts.id, name: concepts.name, sources: concepts.sourceChunkIds })
        .from(concepts)
        .where(inArray(concepts.topicId, subIds))
    : [];
  const nearby = topicConcepts.filter((c) => c.sources.some((id) => windowIds.has(id)));
  const conceptIds = new Set(topicConcepts.map((c) => c.id));

  const avoid = existing.slice(-60).map((e) => `- ${e.question}`).join("\n");
  const prompt = [
    `Tema: ${topic.code} — ${topic.title}`,
    `<material>\n${formatParts(window)}\n</material>`,
    nearby.length ? `Conceptes del tema (posa els seus ids a "concepts"):\n${nearby.map((c) => `${c.id}: ${c.name}`).join("\n")}` : "",
    avoid ? `Ja existeixen aquestes preguntes; no les repeteixis ni en facis de gairebé iguals:\n${avoid}` : "",
    `Escriu ${QUESTIONS_PER_BATCH} preguntes tipus test noves sobre aquest material.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const { contentModel } = await getAiConfig();
  let result;
  try {
    result = await generateJson({
      model: contentModel,
      maxTokens: 8000,
      effort: "medium",
      system: SYSTEM,
      schema: BatchSchema,
      prompt,
    });
  } catch (e) {
    return { ok: false, error: `Error de la IA: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (!result.ok) return { ok: false, error: result.error };

  const seen = new Set(existing.map((e) => normalize(e.question)));
  const rows = [];
  for (const q of result.data.questions) {
    const key = normalize(q.question);
    if (seen.has(key) || new Set(q.options.map(normalize)).size < 4) continue;
    seen.add(key);
    rows.push({
      topicId,
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      answer: q.answer,
      explanation: q.explanation.trim(),
      sourceChunkId: windowIds.has(q.fragment) ? q.fragment : null,
      conceptIds: [...new Set(q.concepts)].filter((id) => conceptIds.has(id)),
      generatedWith: contentModel,
    });
  }
  if (rows.length) await db.insert(exercises).values(rows);
  return { ok: true, created: rows.length };
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** A question ready for the quiz: options shuffled, each one keeping its stored index. */
export type QuizQuestion = {
  id: number;
  topicCode: string;
  question: string;
  options: { text: string; index: number }[];
  answer: number;
  explanation: string;
  source: { documentId: number; label: string } | null;
  failCount: number;
};

/** Per-exercise history: how many times it was answered and failed, and the last result. */
export type History = { answered: number; failed: number; lastCorrect: boolean | null; lastChosen: number | null; lastAt: Date | null };

async function histories(exerciseIds: number[]): Promise<Map<number, History>> {
  const out = new Map<number, History>();
  if (!exerciseIds.length) return out;
  const rows = await getDb()
    .select({ exerciseId: attempts.exerciseId, correct: attempts.correct, chosen: attempts.chosen, createdAt: attempts.createdAt })
    .from(attempts)
    .where(inArray(attempts.exerciseId, exerciseIds))
    .orderBy(desc(attempts.createdAt), desc(attempts.id));
  for (const r of rows) {
    const h = out.get(r.exerciseId);
    if (!h) {
      out.set(r.exerciseId, { answered: 1, failed: r.correct ? 0 : 1, lastCorrect: r.correct, lastChosen: r.chosen, lastAt: r.createdAt });
    } else {
      h.answered++;
      if (!r.correct) h.failed++;
    }
  }
  return out;
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function toQuiz(rows: (typeof exercises.$inferSelect)[], hist: Map<number, History>): Promise<QuizQuestion[]> {
  const db = getDb();
  const topicIds = [...new Set(rows.map((r) => r.topicId))];
  const codes = new Map(
    topicIds.length
      ? (await db.select({ id: topics.id, code: topics.code }).from(topics).where(inArray(topics.id, topicIds))).map((t) => [t.id, t.code ?? ""])
      : [],
  );
  const chunkIds = rows.map((r) => r.sourceChunkId).filter((id): id is number => id !== null);
  const refs = new Map(
    chunkIds.length
      ? (
          await db
            .select({ id: chunks.id, documentId: chunks.documentId, page: chunks.page, section: chunks.section })
            .from(chunks)
            .where(inArray(chunks.id, chunkIds))
        ).map((c) => [c.id, { documentId: c.documentId, label: c.page !== null ? `p. ${c.page}` : (c.section ?? "§") }])
      : [],
  );
  return rows.map((r) => ({
    id: r.id,
    topicCode: codes.get(r.topicId) ?? "",
    question: r.question,
    options: shuffle(r.options.map((text, index) => ({ text, index }))),
    answer: r.answer,
    explanation: r.explanation,
    source: r.sourceChunkId !== null ? (refs.get(r.sourceChunkId) ?? null) : null,
    failCount: hist.get(r.id)?.failed ?? 0,
  }));
}

/**
 * Questions for a normal test of a topic. Mix: questions failed last time
 * (up to a third), then never-answered ones, then the ones answered longest ago.
 */
export async function buildTopicTest(topicId: number, size = QUESTIONS_PER_TEST): Promise<QuizQuestion[]> {
  const rows = await getDb()
    .select()
    .from(exercises)
    .where(and(eq(exercises.topicId, topicId), eq(exercises.reported, false)));
  const hist = await histories(rows.map((r) => r.id));
  const failed = shuffle(rows.filter((r) => hist.get(r.id)?.lastCorrect === false)).sort(
    (a, b) => (hist.get(b.id)?.failed ?? 0) - (hist.get(a.id)?.failed ?? 0),
  );
  const fresh = shuffle(rows.filter((r) => !hist.has(r.id)));
  const known = rows
    .filter((r) => hist.get(r.id)?.lastCorrect === true)
    .sort((a, b) => (hist.get(a.id)!.lastAt!.getTime() - hist.get(b.id)!.lastAt!.getTime()));

  const picked = failed.slice(0, Math.ceil(size / 3));
  for (const r of [...fresh, ...failed.slice(picked.length), ...known]) {
    if (picked.length >= size) break;
    if (!picked.includes(r)) picked.push(r);
  }
  return toQuiz(shuffle(picked), hist);
}

/** A failed question as shown in "Els meus errors". */
export type ErrorItem = QuizQuestion & { topicId: number; topicTitle: string; lastChosen: number; options: { text: string; index: number }[] };

/** Questions whose last answer was wrong; recurrent (failed 2+ times) first. Optionally of one topic. */
export async function loadErrors(topicId?: number): Promise<ErrorItem[]> {
  const db = getDb();
  const answered = await db
    .selectDistinct({ exerciseId: attempts.exerciseId })
    .from(attempts)
    .where(topicId ? eq(attempts.topicId, topicId) : undefined);
  const ids = answered.map((r) => r.exerciseId);
  if (!ids.length) return [];
  const hist = await histories(ids);
  const wrongIds = ids.filter((id) => hist.get(id)?.lastCorrect === false);
  if (!wrongIds.length) return [];
  const rows = await db
    .select()
    .from(exercises)
    .where(and(inArray(exercises.id, wrongIds), eq(exercises.reported, false)));
  const titles = new Map(
    (await db.select({ id: topics.id, title: topics.title }).from(topics).where(inArray(topics.id, [...new Set(rows.map((r) => r.topicId))]))).map(
      (t) => [t.id, t.title],
    ),
  );
  const quiz = await toQuiz(rows, hist);
  return quiz
    .map((q) => {
      const row = rows.find((r) => r.id === q.id)!;
      return {
        ...q,
        options: row.options.map((text, index) => ({ text, index })),
        topicId: row.topicId,
        topicTitle: titles.get(row.topicId) ?? "",
        lastChosen: hist.get(q.id)?.lastChosen ?? -1,
      };
    })
    .sort((a, b) => b.failCount - a.failCount || a.topicCode.localeCompare(b.topicCode));
}

/** Test made only of the student's current errors (recurrent ones first). */
export async function buildErrorsTest(topicId?: number, size = 15): Promise<QuizQuestion[]> {
  const errors = await loadErrors(topicId);
  return errors.slice(0, size).map((e) => ({ ...e, options: shuffle(e.options) }));
}

/** Stores one answer. Returns whether it was right. */
export async function recordAttempt(exerciseId: number, chosen: number, timeMs: number | null): Promise<boolean | null> {
  const db = getDb();
  const [ex] = await db.select({ topicId: exercises.topicId, answer: exercises.answer }).from(exercises).where(eq(exercises.id, exerciseId));
  if (!ex) return null;
  const correct = ex.answer === chosen;
  await db.insert(attempts).values({ exerciseId, topicId: ex.topicId, chosen, correct, timeMs });
  return correct;
}

export async function reportExercise(exerciseId: number): Promise<void> {
  await getDb().update(exercises).set({ reported: true }).where(eq(exercises.id, exerciseId));
}

/** Per-topic numbers for the tests overview. */
export type TopicTestStats = { questions: number; answered: number; correct: number; errors: number; recurrent: number };

export async function topicTestStats(): Promise<Map<number, TopicTestStats>> {
  const db = getDb();
  const rows = await db
    .select({ id: exercises.id, topicId: exercises.topicId })
    .from(exercises)
    .where(eq(exercises.reported, false));
  const hist = await histories(rows.map((r) => r.id));
  const out = new Map<number, TopicTestStats>();
  for (const r of rows) {
    const s = out.get(r.topicId) ?? { questions: 0, answered: 0, correct: 0, errors: 0, recurrent: 0 };
    s.questions++;
    const h = hist.get(r.id);
    if (h) {
      s.answered += h.answered;
      s.correct += h.answered - h.failed;
      if (h.lastCorrect === false) {
        s.errors++;
        if (h.failed >= 2) s.recurrent++;
      }
    }
    out.set(r.topicId, s);
  }
  return out;
}
