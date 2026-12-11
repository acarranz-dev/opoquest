"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAiConfig } from "@/lib/ai";
import { generateTopicStructure } from "@/lib/structure";
import { saveTopicTree } from "@/lib/topic-tree";

const Text = z.string().max(4000);
const TreeSchema = z.object({
  id: z.number().int(),
  title: Text.min(1),
  summary: Text,
  subtopics: z
    .array(
      z.object({
        id: z.number().int().nullable(),
        title: Text.min(1),
        summary: Text,
        concepts: z
          .array(
            z.object({
              id: z.number().int().nullable(),
              name: Text.min(1),
              description: Text,
              sourceChunkIds: z.array(z.number().int()),
            }),
          )
          .max(40),
      }),
    )
    .max(20),
});

export type SaveResult = { ok: boolean; message: string };

export async function saveTopic(tree: unknown, reviewed: boolean): Promise<SaveResult> {
  const parsed = TreeSchema.safeParse(tree);
  if (!parsed.success) {
    return { ok: false, message: "Hi ha camps buits o massa llargs: revisa títols i noms de conceptes." };
  }
  await saveTopicTree(parsed.data, reviewed);
  refresh();
  return { ok: true, message: reviewed ? "Desat i marcat com a revisat." : "Canvis desats." };
}

export async function generateTopic(code: string, force: boolean): Promise<SaveResult> {
  if ((await getAiConfig()).source === null) {
    return { ok: false, message: "Primer cal enllaçar Claude a Configuració." };
  }
  try {
    const r = await generateTopicStructure(code, { force });
    if (r.skipped) return { ok: false, message: `No s'ha generat: ${r.skipped}.` };
    refresh();
    return {
      ok: true,
      message: `Proposta generada: ${r.subtopics} subtemes i ${r.concepts} conceptes (cost aprox. $${r.usage!.costUsd.toFixed(2)}).`,
    };
  } catch (e) {
    return { ok: false, message: `Error generant la proposta: ${e instanceof Error ? e.message : String(e)}` };
  }
}
