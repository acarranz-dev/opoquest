"use server";

import { refresh } from "next/cache";
import { createPlan, getActivePlan, replanFromToday, setSessionDone, type PlanParams } from "@/lib/plan";
import { todayInCatalonia } from "@/lib/planner";
import type { Schedule } from "@/lib/planner";

export type ActionState = { ok: boolean; message: string } | null;

function readParams(formData: FormData): PlanParams | string {
  const examDate = String(formData.get("examDate") ?? "");
  const hoursPerWeek = Number(formData.get("hoursPerWeek"));
  const studyDays = formData
    .getAll("studyDays")
    .map(Number)
    .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate) || Number.isNaN(Date.parse(examDate))) return "Posa la data de l'examen.";
  if (examDate <= todayInCatalonia()) return "La data de l'examen ha de ser posterior a avui.";
  if (!Number.isInteger(hoursPerWeek) || hoursPerWeek < 1 || hoursPerWeek > 70) {
    return "Les hores per setmana han de ser un número entre 1 i 70.";
  }
  if (!studyDays.length) return "Tria almenys un dia de la setmana per estudiar.";
  return { examDate, hoursPerWeek, studyDays: [...new Set(studyDays)].sort() };
}

function describe(schedule: Schedule): string {
  const parts = [
    `${schedule.studyDayCount} dies d'estudi i ${schedule.reviewDayCount} de repàs i simulacres, ${schedule.minutesPerDay} minuts al dia.`,
    ...schedule.warnings,
  ];
  return parts.join(" ");
}

/** Builds a brand-new plan from today (progress of the previous plan is discarded). */
export async function newPlan(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const params = readParams(formData);
  if (typeof params === "string") return { ok: false, message: params };
  const useAi = formData.get("useAi") === "on";
  const { schedule, aiError } = await createPlan(params, useAi);
  refresh();
  const ai = useAi && !aiError ? "La IA ha revisat l'ordre i les prioritats. " : "";
  return { ok: !aiError, message: `Pla creat. ${ai}${describe(schedule)}${aiError ? ` ${aiError}` : ""}` };
}

/** Changes date, hours or days and re-spreads what is pending, keeping what is done. */
export async function updatePlan(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const params = readParams(formData);
  if (typeof params === "string") return { ok: false, message: params };
  const plan = await getActivePlan();
  if (!plan) return { ok: false, message: "Encara no hi ha cap pla." };
  const schedule = await replanFromToday(plan.id, params);
  refresh();
  return { ok: true, message: `Pla recalculat des d'avui. ${describe(schedule)}` };
}

export async function replan(): Promise<void> {
  const plan = await getActivePlan();
  if (plan) await replanFromToday(plan.id);
  refresh();
}

export async function toggleSession(id: number, done: boolean): Promise<void> {
  await setSessionDone(id, done);
  refresh();
}
