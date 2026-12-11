"use client";

import { useActionState } from "react";
import { newPlan, updatePlan, type ActionState } from "./actions";

const WEEKDAYS = [
  [1, "Dl"],
  [2, "Dt"],
  [3, "Dc"],
  [4, "Dj"],
  [5, "Dv"],
  [6, "Ds"],
  [7, "Dg"],
] as const;

const button =
  "w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60";

function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p
      aria-live="polite"
      className={`text-sm ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}
    >
      {state.message}
    </p>
  );
}

export type PlanDefaults = { examDate: string; hoursPerWeek: number; studyDays: number[] };

function Fields({ defaults, minDate }: { defaults: PlanDefaults; minDate: string }) {
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Data de l&apos;examen</span>
          <input
            type="date"
            name="examDate"
            required
            min={minDate}
            defaultValue={defaults.examDate}
            className="rounded-lg border border-foreground/20 bg-transparent px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Hores per setmana</span>
          <input
            type="number"
            name="hoursPerWeek"
            required
            min={1}
            max={70}
            defaultValue={defaults.hoursPerWeek}
            className="w-28 rounded-lg border border-foreground/20 bg-transparent px-3 py-2"
          />
        </label>
      </div>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="font-medium">Dies que estudies</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {WEEKDAYS.map(([n, label]) => (
            <label
              key={n}
              className="flex cursor-pointer items-center gap-1.5 rounded-full border border-foreground/20 px-3 py-1 has-[:checked]:border-emerald-700 has-[:checked]:bg-emerald-50 dark:has-[:checked]:bg-emerald-900/30"
            >
              <input type="checkbox" name="studyDays" value={n} defaultChecked={defaults.studyDays.includes(n)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export function NewPlanForm({
  defaults,
  minDate,
  aiLinked,
  replacing,
}: {
  defaults: PlanDefaults;
  minDate: string;
  aiLinked: boolean;
  replacing: boolean;
}) {
  const [state, action, pending] = useActionState(newPlan, null);
  return (
    <form
      action={action}
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        if (replacing && !confirm("Es farà un pla nou des de zero i es perdran les marques de fet. Continuar?")) {
          e.preventDefault();
        }
      }}
    >
      <Fields defaults={defaults} minDate={minDate} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="useAi" defaultChecked={aiLinked} disabled={!aiLinked} className="mt-1" />
        <span>
          Que la IA decideixi l&apos;ordre i la prioritat dels temes i expliqui l&apos;estratègia
          <span className="block text-foreground/60">
            {aiLinked
              ? "Fa servir el model de «Generar contingut» de Configuració. Costa uns cèntims i tarda fins a un minut."
              : "Cal enllaçar Claude a Configuració. Sense IA, el pla segueix l'ordre del temari."}
          </span>
        </span>
      </label>
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Preparant el pla…" : replacing ? "Fer un pla nou" : "Crear el meu pla"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function UpdatePlanForm({ defaults, minDate }: { defaults: PlanDefaults; minDate: string }) {
  const [state, action, pending] = useActionState(updatePlan, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Fields defaults={defaults} minDate={minDate} />
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Recalculant…" : "Desar i recalcular"}
      </button>
      <Feedback state={state} />
    </form>
  );
}
