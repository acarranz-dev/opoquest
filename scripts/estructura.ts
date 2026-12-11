/**
 * Topic structure (phase 2).
 *
 *   npm run estructura -- --seed            # blocks, topics and their documents (no AI, free)
 *   npm run estructura -- --estimate        # size of each topic and estimated cost (no AI, free)
 *   npm run estructura -- --topic PE-T09    # AI proposal for one topic
 *   npm run estructura -- --all             # AI proposal for every pending/proposed topic
 *   add --force to regenerate topics already marked as reviewed
 *   npm run estructura -- --dump PE-T09 fitxer.txt          # material of a topic, as the AI sees it
 *   npm run estructura -- --import PE-T09 proposta.json [--by nom]  # store a proposal made outside the app
 */
import { readFile, writeFile } from "node:fs/promises";
import { allTopicCodes, generateTopicStructure, importProposal, seedSyllabus, topicMaterial } from "../src/lib/structure";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => args[args.indexOf(name) + 1];

async function estimate() {
  const { getDb, schema } = await import("../src/db");
  const { getAiConfig } = await import("../src/lib/ai");
  const { sql, eq, and, isNull, asc } = await import("drizzle-orm");
  const { topics, topicSources, chunks } = schema;
  const rows = await getDb()
    .select({ code: topics.code, chars: sql<number>`coalesce(sum(${chunks.charCount}),0)::int` })
    .from(topics)
    .leftJoin(topicSources, and(eq(topicSources.topicId, topics.id), eq(topicSources.role, "primary")))
    .leftJoin(chunks, eq(chunks.documentId, topicSources.documentId))
    .where(isNull(topics.parentId))
    .groupBy(topics.id)
    .orderBy(asc(topics.subjectId), asc(topics.ordinal));
  const { contentModel } = await getAiConfig();
  const price: Record<string, [number, number]> = {
    "claude-opus-5-5": [4, 20],
    "claude-sonnet-5-5": [2, 10],
    "claude-haiku-5-5": [0.1, 0.5],
  };
  const [pin, pout] = price[contentModel];
  let total = 0;
  for (const r of rows) {
    // ~3.5 characters per token for Catalan; ~6k output tokens (incl. thinking) per topic
    const tokens = Math.round(r.chars / 3.5);
    const cost = r.chars ? (tokens * pin + 6000 * pout) / 1e6 : 0;
    total += cost;
    console.log(`${r.code!.padEnd(9)} ${String(tokens).padStart(7)} tokens  ~$${cost.toFixed(2)}`);
  }
  console.log(`\nModel: ${contentModel} · Total estimat: ~$${total.toFixed(2)}`);
}

async function main() {
  if (flag("--seed")) {
    const r = await seedSyllabus();
    console.log(`Temes: ${r.topics} · Documents enllaçats: ${r.sources}`);
    return;
  }
  if (flag("--estimate")) return estimate();
  if (flag("--dump")) {
    const [code, file] = [value("--dump"), args[args.indexOf("--dump") + 2]];
    const text = await topicMaterial(code);
    await writeFile(file, text);
    console.log(`${code}: ${text.length} caràcters → ${file}`);
    return;
  }
  if (flag("--import")) {
    const [code, file] = [value("--import"), args[args.indexOf("--import") + 2]];
    const by = flag("--by") ? value("--by") : "claude-code";
    const r = await importProposal(code, JSON.parse(await readFile(file, "utf8")), by);
    console.log(`${code}: ${r.subtopics} subtemes, ${r.concepts} conceptes importats`);
    return;
  }

  const codes = flag("--all") ? await allTopicCodes() : flag("--topic") ? [value("--topic")] : [];
  if (!codes.length) {
    console.log("Indica --seed, --estimate, --topic CODI o --all");
    return;
  }
  let spent = 0;
  for (const code of codes) {
    const started = Date.now();
    process.stdout.write(`${code.padEnd(9)} … `);
    try {
      const r = await generateTopicStructure(code, { force: flag("--force") });
      if (r.skipped) {
        console.log(`omès: ${r.skipped}`);
        continue;
      }
      spent += r.usage!.costUsd;
      console.log(
        `${r.subtopics} subtemes, ${r.concepts} conceptes · ${r.usage!.input}+${r.usage!.output} tokens · ` +
          `$${r.usage!.costUsd.toFixed(3)} · ${Math.round((Date.now() - started) / 1000)}s`,
      );
    } catch (e) {
      console.log(`ERROR: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`\nCost total: $${spent.toFixed(2)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
