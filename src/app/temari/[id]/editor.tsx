"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { ConceptNode, SubtopicNode, TopicTree } from "@/lib/topic-tree";
import { generateTopic, saveTopic, type SaveResult } from "./actions";

export type RefInfo = { documentId: number; label: string };

const input = "w-full rounded-lg border border-foreground/15 bg-transparent px-3 py-1.5";
const smallBtn = "rounded-full border border-foreground/20 px-3 py-1 text-xs hover:bg-foreground/5";

export function TopicEditor({ initial, refs }: { initial: TopicTree; refs: Record<number, RefInfo> }) {
  const [title, setTitle] = useState(initial.title);
  const [summary, setSummary] = useState(initial.summary);
  const [subs, setSubs] = useState<SubtopicNode[]>(initial.subtopics);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, start] = useTransition();
  const [generating, startGen] = useTransition();

  const touch = () => {
    setDirty(true);
    setResult(null);
  };
  const updateSub = (i: number, patch: Partial<SubtopicNode>) => {
    setSubs((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    touch();
  };
  const updateConcept = (i: number, k: number, patch: Partial<ConceptNode>) =>
    updateSub(i, { concepts: subs[i].concepts.map((c, j) => (j === k ? { ...c, ...patch } : c)) });

  const save = (reviewed: boolean) =>
    start(async () => {
      const r = await saveTopic({ id: initial.id, title, summary, subtopics: subs }, reviewed);
      setResult(r);
      if (r.ok) setDirty(false);
    });

  const generate = () => {
    const force = initial.status === "reviewed";
    const warning =
      initial.subtopics.length > 0
        ? "Es substituirà l'estructura actual per una proposta nova de la IA (cost aprox. 0,20 $). Continuar?"
        : "La IA llegirà el material del tema i en proposarà l'estructura (cost aprox. 0,20 $). Continuar?";
    if (!confirm(warning)) return;
    startGen(async () => setResult(await generateTopic(initial.code, force)));
  };

  const conceptCount = subs.reduce((n, s) => n + s.concepts.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <input
          aria-label="Títol del tema"
          value={title}
          onChange={(e) => (setTitle(e.target.value), touch())}
          className={`${input} text-2xl font-bold`}
        />
        <textarea
          aria-label="Resum del tema"
          value={summary}
          onChange={(e) => (setSummary(e.target.value), touch())}
          rows={3}
          placeholder="Resum del tema"
          className={`${input} text-sm`}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={generate}
          disabled={generating || pending}
          className="rounded-full border border-emerald-700 px-4 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
        >
          {generating ? "Generant… (pot trigar 1–2 min)" : subs.length ? "Tornar a generar amb IA" : "Generar proposta amb IA"}
        </button>
        <span className="text-sm text-foreground/60">
          {subs.length} subtemes · {conceptCount} conceptes
        </span>
      </div>

      {subs.length === 0 && !generating && (
        <p className="rounded-xl border border-dashed border-foreground/20 p-5 text-sm text-foreground/60">
          Encara no hi ha estructura. Genera una proposta amb la IA o afegeix els subtemes a mà.
        </p>
      )}

      <ol className="flex flex-col gap-5">
        {subs.map((sub, i) => (
          <li key={sub.id ?? `new-${i}`} className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-4">
            <div className="flex items-start gap-2">
              <span className="pt-2 text-sm font-semibold text-foreground/50">{i + 1}.</span>
              <div className="flex flex-1 flex-col gap-2">
                <input
                  aria-label="Títol del subtema"
                  value={sub.title}
                  onChange={(e) => updateSub(i, { title: e.target.value })}
                  className={`${input} font-semibold`}
                />
                <textarea
                  aria-label="Resum del subtema"
                  value={sub.summary}
                  onChange={(e) => updateSub(i, { summary: e.target.value })}
                  rows={2}
                  className={`${input} text-sm`}
                />
              </div>
              <div className="flex flex-col gap-1">
                <button className={smallBtn} disabled={i === 0} onClick={() => (setSubs((s) => swap(s, i, i - 1)), touch())}>
                  ↑
                </button>
                <button className={smallBtn} disabled={i === subs.length - 1} onClick={() => (setSubs((s) => swap(s, i, i + 1)), touch())}>
                  ↓
                </button>
                <button
                  className={`${smallBtn} text-red-700 dark:text-red-400`}
                  onClick={() => confirm("Esborrar el subtema i els seus conceptes?") && (setSubs((s) => s.filter((_, j) => j !== i)), touch())}
                >
                  ✕
                </button>
              </div>
            </div>

            <ul className="flex flex-col gap-2 pl-6">
              {sub.concepts.map((c, k) => (
                <li key={c.id ?? `new-${k}`} className="flex flex-col gap-1 rounded-xl bg-foreground/[0.03] p-3">
                  <div className="flex gap-2">
                    <input
                      aria-label="Nom del concepte"
                      value={c.name}
                      onChange={(e) => updateConcept(i, k, { name: e.target.value })}
                      className={`${input} text-sm font-medium`}
                    />
                    <button
                      className={`${smallBtn} text-red-700 dark:text-red-400`}
                      onClick={() => updateSub(i, { concepts: sub.concepts.filter((_, j) => j !== k) })}
                    >
                      ✕
                    </button>
                  </div>
                  <textarea
                    aria-label="Descripció del concepte"
                    value={c.description}
                    onChange={(e) => updateConcept(i, k, { description: e.target.value })}
                    rows={2}
                    className={`${input} text-sm`}
                  />
                  {c.sourceChunkIds.length > 0 && (
                    <p className="flex flex-wrap gap-2 text-xs text-foreground/60">
                      Font:
                      {c.sourceChunkIds.map((id) =>
                        refs[id] ? (
                          <Link
                            key={id}
                            href={`/material/${refs[id].documentId}#f${id}`}
                            target="_blank"
                            className="text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            {refs[id].label}
                          </Link>
                        ) : null,
                      )}
                    </p>
                  )}
                </li>
              ))}
              <li>
                <button
                  className={smallBtn}
                  onClick={() =>
                    updateSub(i, { concepts: [...sub.concepts, { id: null, name: "Nou concepte", description: "", sourceChunkIds: [] }] })
                  }
                >
                  + Concepte
                </button>
              </li>
            </ul>
          </li>
        ))}
      </ol>

      <button
        className={`${smallBtn} w-fit`}
        onClick={() => (setSubs((s) => [...s, { id: null, title: "Nou subtema", summary: "", concepts: [] }]), touch())}
      >
        + Subtema
      </button>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-foreground/10 bg-background py-4">
        <button
          onClick={() => save(false)}
          disabled={pending || generating || !dirty}
          className="rounded-full border border-foreground/20 px-5 py-2 text-sm font-semibold hover:bg-foreground/5 disabled:opacity-50"
        >
          Desar canvis
        </button>
        <button
          onClick={() => save(true)}
          disabled={pending || generating || subs.length === 0}
          className="rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {pending ? "Desant…" : "Desar i marcar revisat ✓"}
        </button>
        {dirty && <span className="text-xs text-amber-700 dark:text-amber-400">Canvis sense desar</span>}
        {result && (
          <span aria-live="polite" className={`text-sm ${result.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
            {result.message}
          </span>
        )}
      </div>
    </div>
  );
}

function swap<T>(list: T[], a: number, b: number): T[] {
  const copy = [...list];
  [copy[a], copy[b]] = [copy[b], copy[a]];
  return copy;
}
