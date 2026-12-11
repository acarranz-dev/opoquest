import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { generateJson, getAiConfig } from "@/lib/ai";
import { newestOfficial, SYLLABUS } from "@/lib/syllabus";

const { documents, chunks, subjects, topics, topicSources, concepts } = schema;

/** USD per million tokens (input, output). Cache reads are billed at 10% of input. */
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

/** Creates/updates blocks, top-level topics and their source documents from SYLLABUS. No AI. */
export async function seedSyllabus(): Promise<{ topics: number; sources: number }> {
  const db = getDb();
  const docs = await db.select({ id: documents.id, path: documents.path }).from(documents);
  let topicCount = 0;
  let sourceCount = 0;

  for (const [si, subject] of SYLLABUS.entries()) {
    const [{ id: subjectId }] = await db
      .insert(subjects)
      .values({ slug: subject.slug, title: subject.title, ordinal: si })
      .onConflictDoUpdate({ target: subjects.slug, set: { title: subject.title, ordinal: si } })
      .returning({ id: subjects.id });

    for (const [ti, def] of subject.topics.entries()) {
      const existing = await db.select().from(topics).where(eq(topics.code, def.code));
      let topicId: number;
      if (existing.length) {
        topicId = existing[0].id;
        await db.update(topics).set({ subjectId, ordinal: ti }).where(eq(topics.id, topicId));
      } else {
        [{ id: topicId }] = await db
          .insert(topics)
          .values({ subjectId, code: def.code, title: def.title, ordinal: ti })
          .returning({ id: topics.id });
      }
      topicCount++;

      const matched = docs
        .map((d) => ({ ...d, role: def.source(d.path) }))
        .filter((d): d is typeof d & { role: "primary" | "extra" } => d.role !== null);
      const keep = new Set(newestOfficial(matched.map((d) => d.path)));
      await db.delete(topicSources).where(eq(topicSources.topicId, topicId));
      const rows = matched
        .filter((d) => keep.has(d.path))
        .map((d) => ({ topicId, documentId: d.id, role: d.role }));
      if (rows.length) await db.insert(topicSources).values(rows);
      sourceCount += rows.length;
    }
  }
  return { topics: topicCount, sources: sourceCount };
}

const StructureSchema = z.object({
  title: z.string().describe("Títol oficial i complet del tema, en català"),
  summary: z.string().describe("Resum del tema en 2-4 frases"),
  subtopics: z.array(
    z.object({
      title: z.string(),
      summary: z.string().describe("1-2 frases"),
      concepts: z.array(
        z.object({
          name: z.string().describe("Nom curt i concret del concepte"),
          description: z.string().describe("Què cal saber, en 1-2 frases, amb dades concretes del temari"),
          fragments: z.array(z.number().int()).describe("ids dels fragments que el justifiquen"),
        }),
      ),
    }),
  ),
});

export type StructureProposal = z.infer<typeof StructureSchema>;

const SYSTEM = `Ets un preparador expert de l'oposició d'Agents Rurals de la Generalitat de Catalunya (escala bàsica).
Analitzes el material d'un tema i en proposes l'estructura d'estudi. Aquesta estructura servirà per generar apunts, preguntes tipus test i fer el seguiment de què domina l'alumne, així que ha de ser fidel al material i útil per estudiar.

Regles:
- Fes servir NOMÉS el material proporcionat. No afegeixis coneixement extern.
- Escriu en català.
- No et limitis als títols visibles: agrupa el contingut per idees i proposa entre 3 i 8 subtemes coherents.
- Cada subtema té entre 3 i 8 conceptes. Un concepte és una idea atòmica i avaluable amb una pregunta (una definició, un termini, una competència, un requisit, una xifra, una classificació...). Evita conceptes genèrics com "Introducció".
- La descripció de cada concepte ha d'incloure les dades concretes que cal recordar (xifres, terminis, òrgans, articles) tal com surten al material.
- A "fragments" posa només ids de fragments que apareixen al material i que justifiquen el concepte.`;

type Usage = { input: number; output: number; cacheRead: number; costUsd: number };

/** Asks the AI for the structure of one top-level topic and stores it as a proposal. */
export async function generateTopicStructure(
  code: string,
  opts: { force?: boolean } = {},
): Promise<{ skipped?: string; subtopics?: number; concepts?: number; usage?: Usage }> {
  const db = getDb();
  const [topic] = await db.select().from(topics).where(eq(topics.code, code));
  if (!topic) return { skipped: `no existeix el tema ${code} (executa --seed)` };
  if (topic.status === "reviewed" && !opts.force) return { skipped: "ja està revisat (usa --force per regenerar)" };

  const sources = await db
    .select({ documentId: topicSources.documentId })
    .from(topicSources)
    .where(and(eq(topicSources.topicId, topic.id), eq(topicSources.role, "primary")));
  if (!sources.length) return { skipped: "no té documents principals" };

  const parts = await db
    .select({ id: chunks.id, page: chunks.page, section: chunks.section, text: chunks.text, path: documents.path })
    .from(chunks)
    .innerJoin(documents, eq(documents.id, chunks.documentId))
    .where(inArray(chunks.documentId, sources.map((s) => s.documentId)))
    .orderBy(asc(documents.path), asc(chunks.ordinal));
  if (!parts.length) return { skipped: "els documents no tenen text extraïble" };

  const material = formatMaterial(parts);

  const { contentModel } = await getAiConfig();
  const result = await generateJson({
    model: contentModel,
    maxTokens: 16000,
    effort: "high",
    system: SYSTEM,
    schema: StructureSchema,
    prompt: `Tema: ${topic.code} — ${topic.title}\n\n<material>\n${material}\n</material>\n\nProposa l'estructura d'estudi d'aquest tema.`,
  });
  if (!result.ok) return { skipped: result.error };
  const proposal = result.data;

  const validIds = new Set(parts.map((p) => p.id));
  const [inPrice, outPrice] = PRICES[contentModel] ?? [0, 0];
  const u = result.usage;
  // No usage (and no cost) when it runs on the student's subscription.
  const usage: Usage | undefined = u
    ? { ...u, costUsd: (u.input * inPrice + u.cacheRead * inPrice * 0.1 + u.output * outPrice) / 1e6 }
    : undefined;

  const stored = await storeProposal(topic.id, proposal, contentModel, validIds);
  return { ...stored, usage };
}


/**
 * Replaces a topic's proposal (subtopics and their concepts) with `proposal`.
 * Fragment ids not in `validIds` are dropped. Used by the AI generator and by
 * proposals imported from a file.
 */
export async function storeProposal(
  topicId: number,
  proposal: StructureProposal,
  generatedWith: string,
  validIds: Set<number>,
): Promise<{ subtopics: number; concepts: number }> {
  const db = getDb();
  const [topic] = await db.select().from(topics).where(eq(topics.id, topicId));
  const contentModel = generatedWith;
  // Replace previous proposal: subtopics (and their concepts via cascade) are rebuilt.
  await db.delete(topics).where(eq(topics.parentId, topic.id));
  await db.delete(concepts).where(eq(concepts.topicId, topic.id));
  await db
    .update(topics)
    .set({
      title: proposal.title.trim() || topic.title,
      summary: proposal.summary.trim(),
      status: "proposed",
      generatedWith: contentModel,
      generatedAt: new Date(),
      reviewedAt: null,
    })
    .where(eq(topics.id, topic.id));

  let conceptCount = 0;
  for (const [si, sub] of proposal.subtopics.entries()) {
    const [{ id: subId }] = await db
      .insert(topics)
      .values({
        subjectId: topic.subjectId,
        parentId: topic.id,
        title: sub.title.trim(),
        summary: sub.summary.trim(),
        ordinal: si,
        status: "proposed",
        generatedWith: contentModel,
        generatedAt: new Date(),
      })
      .returning({ id: topics.id });
    const rows = sub.concepts.map((c, ci) => ({
      topicId: subId,
      name: c.name.trim(),
      description: c.description.trim(),
      ordinal: ci,
      sourceChunkIds: [...new Set(c.fragments)].filter((id) => validIds.has(id)),
    }));
    if (rows.length) await db.insert(concepts).values(rows);
    conceptCount += rows.length;
  }

  return { subtopics: proposal.subtopics.length, concepts: conceptCount };
}

/** Validates a proposal file (same shape the AI returns) and stores it for `code`. */
export async function importProposal(code: string, data: unknown, generatedWith: string) {
  const proposal = StructureSchema.parse(data);
  const db = getDb();
  const [topic] = await db.select().from(topics).where(eq(topics.code, code));
  if (!topic) throw new Error(`No existeix el tema ${code}`);
  const docIds = (
    await db.select({ id: topicSources.documentId }).from(topicSources).where(eq(topicSources.topicId, topic.id))
  ).map((r) => r.id);
  const ids = docIds.length
    ? (await db.select({ id: chunks.id }).from(chunks).where(inArray(chunks.documentId, docIds))).map((r) => r.id)
    : [];
  return storeProposal(topic.id, proposal, generatedWith, new Set(ids));
}

/** Material of a topic's primary documents, formatted with fragment ids (as sent to the AI). */
export async function topicMaterial(code: string): Promise<string> {
  const db = getDb();
  const [topic] = await db.select().from(topics).where(eq(topics.code, code));
  if (!topic) throw new Error(`No existeix el tema ${code}`);
  const sources = await db
    .select({ documentId: topicSources.documentId })
    .from(topicSources)
    .where(and(eq(topicSources.topicId, topic.id), eq(topicSources.role, "primary")));
  const parts = sources.length
    ? await db
        .select({ id: chunks.id, page: chunks.page, section: chunks.section, text: chunks.text, path: documents.path })
        .from(chunks)
        .innerJoin(documents, eq(documents.id, chunks.documentId))
        .where(inArray(chunks.documentId, sources.map((s) => s.documentId)))
        .orderBy(asc(documents.path), asc(chunks.ordinal))
    : [];
  return formatMaterial(parts);
}

function formatMaterial(parts: { id: number; page: number | null; section: string | null; text: string; path: string }[]) {
  return parts
    .map((p) => {
      const where = p.page !== null ? `pàg. ${p.page}` : (p.section ?? "");
      const doc = p.path.slice(p.path.lastIndexOf("/") + 1);
      return `<fragment id="${p.id}" document="${doc}" lloc="${where}">\n${p.text}\n</fragment>`;
    })
    .join("\n");
}

/** Top-level topic codes in syllabus order. */
export async function allTopicCodes(): Promise<string[]> {
  const rows = await getDb()
    .select({ code: topics.code })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(isNull(topics.parentId))
    .orderBy(asc(subjects.ordinal), asc(topics.ordinal));
  return rows.map((r) => r.code!).filter(Boolean);
}
