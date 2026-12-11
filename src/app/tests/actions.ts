"use server";

import { refresh } from "next/cache";
import { getAiConfig } from "@/lib/ai";
import { generateExercises, recordAttempt, reportExercise } from "@/lib/exercises";

export type GenerateState = { ok: boolean; message: string } | null;

export async function generateQuestions(topicId: number, _prev: GenerateState): Promise<GenerateState> {
  if (!Number.isInteger(topicId)) return { ok: false, message: "Tema no vàlid." };
  const { source } = await getAiConfig();
  if (!source) return { ok: false, message: "Cal enllaçar Claude a Configuració per generar preguntes." };
  const result = await generateExercises(topicId);
  if (!result.ok) return { ok: false, message: result.error };
  refresh();
  return result.created
    ? { ok: true, message: `${result.created} preguntes noves afegides al banc del tema.` }
    : { ok: false, message: "La IA no ha tornat cap pregunta nova. Torna-ho a provar." };
}

export async function answerQuestion(exerciseId: number, chosen: number, timeMs: number): Promise<boolean | null> {
  if (!Number.isInteger(exerciseId) || !Number.isInteger(chosen) || chosen < 0 || chosen > 3) return null;
  const ms = Number.isFinite(timeMs) && timeMs >= 0 ? Math.min(Math.round(timeMs), 3_600_000) : null;
  return recordAttempt(exerciseId, chosen, ms);
}

export async function reportQuestion(exerciseId: number): Promise<void> {
  if (Number.isInteger(exerciseId)) await reportExercise(exerciseId);
}
