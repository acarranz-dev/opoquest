import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";

const { topics, concepts, subjects, topicSources, documents, chunks } = schema;

export type ConceptNode = { id: number | null; name: string; description: string; sourceChunkIds: number[] };
export type SubtopicNode = { id: number | null; title: string; summary: string; concepts: ConceptNode[] };
export type TopicTree = {
  id: number;
  code: string;
  subject: string;
  title: string;
  summary: string;
  status: "pending" | "proposed" | "reviewed";
  generatedWith: string | null;
  subtopics: SubtopicNode[];
};

export async function loadTopicTree(id: number): Promise<TopicTree | null> {
  const db = getDb();
  const [row] = await db
    .select({ topic: topics, subject: subjects.title })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(and(eq(topics.id, id), isNull(topics.parentId)));
  if (!row) return null;
  const subs = await db.select().from(topics).where(eq(topics.parentId, id)).orderBy(asc(topics.ordinal));
  const cons = subs.length
    ? await db
        .select()
        .from(concepts)
        .where(inArray(concepts.topicId, subs.map((s) => s.id)))
        .orderBy(asc(concepts.ordinal))
    : [];
  return {
    id: row.topic.id,
    code: row.topic.code ?? "",
    subject: row.subject,
    title: row.topic.title,
    summary: row.topic.summary ?? "",
    status: row.topic.status,
    generatedWith: row.topic.generatedWith,
    subtopics: subs.map((s) => ({
      id: s.id,
      title: s.title,
      summary: s.summary ?? "",
      concepts: cons
        .filter((c) => c.topicId === s.id)
        .map((c) => ({ id: c.id, name: c.name, description: c.description ?? "", sourceChunkIds: c.sourceChunkIds })),
    })),
  };
}

export type SourceDoc = { documentId: number; path: string; role: string };
export type ChunkRef = { chunkId: number; documentId: number; page: number | null; section: string | null };

export async function loadTopicSources(id: number): Promise<{ docs: SourceDoc[]; refs: Map<number, ChunkRef> }> {
  const db = getDb();
  const docs = await db
    .select({ documentId: documents.id, path: documents.path, role: topicSources.role })
    .from(topicSources)
    .innerJoin(documents, eq(documents.id, topicSources.documentId))
    .where(eq(topicSources.topicId, id))
    .orderBy(asc(topicSources.role), asc(documents.path));
  const primaryIds = docs.filter((d) => d.role === "primary").map((d) => d.documentId);
  const rows = primaryIds.length
    ? await db
        .select({ chunkId: chunks.id, documentId: chunks.documentId, page: chunks.page, section: chunks.section })
        .from(chunks)
        .where(inArray(chunks.documentId, primaryIds))
    : [];
  return { docs, refs: new Map(rows.map((r) => [r.chunkId, r])) };
}

/**
 * Saves an edited tree: updates rows that keep their id, inserts new ones (id null)
 * and deletes the ones that disappeared. Ids are checked to belong to this topic.
 */
export async function saveTopicTree(tree: Omit<TopicTree, "code" | "subject" | "status" | "generatedWith">, reviewed: boolean) {
  const db = getDb();
  const [topic] = await db.select().from(topics).where(and(eq(topics.id, tree.id), isNull(topics.parentId)));
  if (!topic) throw new Error("Tema inexistent");

  const existingSubs = await db.select({ id: topics.id }).from(topics).where(eq(topics.parentId, topic.id));
  const subIds = new Set(existingSubs.map((s) => s.id));
  const existingCons = subIds.size
    ? await db.select({ id: concepts.id, topicId: concepts.topicId }).from(concepts).where(inArray(concepts.topicId, [...subIds]))
    : [];

  const keptSubs = new Set(tree.subtopics.map((s) => s.id).filter((id): id is number => id !== null && subIds.has(id)));
  const removedSubs = [...subIds].filter((id) => !keptSubs.has(id));
  if (removedSubs.length) await db.delete(topics).where(inArray(topics.id, removedSubs));

  await db
    .update(topics)
    .set({
      title: tree.title.trim() || topic.title,
      summary: tree.summary.trim(),
      status: reviewed ? "reviewed" : topic.status === "pending" ? "proposed" : topic.status,
      reviewedAt: reviewed ? new Date() : topic.reviewedAt,
    })
    .where(eq(topics.id, topic.id));

  for (const [si, sub] of tree.subtopics.entries()) {
    let subId: number;
    if (sub.id !== null && subIds.has(sub.id)) {
      subId = sub.id;
      await db.update(topics).set({ title: sub.title.trim(), summary: sub.summary.trim(), ordinal: si }).where(eq(topics.id, subId));
    } else {
      [{ id: subId }] = await db
        .insert(topics)
        .values({ subjectId: topic.subjectId, parentId: topic.id, title: sub.title.trim(), summary: sub.summary.trim(), ordinal: si, status: "proposed" })
        .returning({ id: topics.id });
    }

    const own = existingCons.filter((c) => c.topicId === subId).map((c) => c.id);
    const kept = new Set(sub.concepts.map((c) => c.id).filter((id): id is number => id !== null && own.includes(id)));
    const removed = own.filter((id) => !kept.has(id));
    if (removed.length) await db.delete(concepts).where(inArray(concepts.id, removed));

    for (const [ci, c] of sub.concepts.entries()) {
      const values = { name: c.name.trim(), description: c.description.trim(), ordinal: ci };
      if (c.id !== null && kept.has(c.id)) {
        await db.update(concepts).set(values).where(eq(concepts.id, c.id));
      } else {
        await db.insert(concepts).values({ ...values, topicId: subId, sourceChunkIds: c.sourceChunkIds.slice(0, 50) });
      }
    }
  }
}
