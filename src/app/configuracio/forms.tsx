"use client";

import { useActionState } from "react";
import { MODELS, type ModelId } from "@/lib/ai-models";
import { linkClaude, linkClaudeCode, saveModels, unlinkClaude, unlinkClaudeCode, type ActionState } from "./actions";

function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p
      aria-live="polite"
      className={`text-sm ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}
    >
      {state.message}
    </p>
  );
}

const button =
  "w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60";

export function LinkForm({ linked }: { linked: boolean }) {
  const [state, action, pending] = useActionState(linkClaude, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="apiKey" className="text-sm font-medium">
        {linked ? "Canviar la clau d'API" : "Clau d'API d'Anthropic"}
      </label>
      <input
        id="apiKey"
        name="apiKey"
        type="password"
        autoComplete="off"
        required
        placeholder="sk-ant-..."
        className="rounded-lg border border-foreground/20 bg-transparent px-3 py-2 font-mono text-sm"
      />
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Comprovant…" : "Enllaçar amb Claude"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function UnlinkButton() {
  return (
    <form action={unlinkClaude}>
      <button type="submit" className="text-sm text-red-700 hover:underline dark:text-red-400">
        Desenllaçar
      </button>
    </form>
  );
}

export function ModelsForm({ content, tutor }: { content: ModelId; tutor: ModelId }) {
  const [state, action, pending] = useActionState(saveModels, null);
  const select = (name: string, label: string, value: ModelId, help: string) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <span className="text-foreground/60">{help}</span>
      <select
        name={name}
        defaultValue={value}
        className="rounded-lg border border-foreground/20 bg-background px-3 py-2"
      >
        {MODELS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      {select("contentModel", "Generar contingut", content, "Temes, apunts, preguntes i filtre de qualitat (es fa poques vegades).")}
      {select("tutorModel", "Professor i informe setmanal", tutor, "Ús diari: xat del professor.")}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Desant…" : "Desar models"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function ClaudeCodeCheck({ linked }: { linked: boolean }) {
  const [state, action, pending] = useActionState(linkClaudeCode, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Comprovant (pot trigar uns segons)…" : linked ? "Tornar a comprovar" : "Comprovar i enllaçar"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function UnlinkClaudeCodeButton() {
  return (
    <form action={unlinkClaudeCode}>
      <button type="submit" className="text-sm text-red-700 hover:underline dark:text-red-400">
        Desenllaçar
      </button>
    </form>
  );
}
