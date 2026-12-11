"use client";

import { useActionState } from "react";
import { generateQuestions } from "./actions";

/** Asks Claude for a new batch of questions of the topic. */
export function GenerateButton({ topicId, first }: { topicId: number; first: boolean }) {
  const [state, action, pending] = useActionState(generateQuestions.bind(null, topicId), null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <button
        type="submit"
        disabled={pending}
        className={
          first
            ? "w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            : "w-fit rounded-full border border-emerald-700 px-5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
        }
      >
        {pending ? "Claude està preparant les preguntes… (fins a 2 minuts)" : first ? "Generar les primeres preguntes" : "Generar 10 preguntes més"}
      </button>
      {state && (
        <p
          aria-live="polite"
          className={`text-sm ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
