import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { loadTopicSources, loadTopicTree } from "@/lib/topic-tree";
import { DbNotice } from "../../material/db-notice";
import { StatusBadge } from "../status";
import { TopicEditor, type RefInfo } from "./editor";

/** AI generation of one topic can take a couple of minutes. */
export const maxDuration = 300;

export default async function TopicPage({ params }: PageProps<"/temari/[id]">) {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const tree = await loadTopicTree(id);
  if (!tree) notFound();
  const { docs, refs } = await loadTopicSources(id);

  // Only send the page/section info of the fragments actually cited by concepts.
  const used: Record<number, RefInfo> = {};
  for (const sub of tree.subtopics)
    for (const c of sub.concepts)
      for (const chunkId of c.sourceChunkIds) {
        const r = refs.get(chunkId);
        if (r) used[chunkId] = { documentId: r.documentId, label: r.page !== null ? `p. ${r.page}` : (r.section ?? "§") };
      }

  const name = (path: string) => path.slice(path.lastIndexOf("/") + 1);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/temari" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← Temari
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-foreground/60">{tree.code}</span>
          <StatusBadge status={tree.status} />
          {tree.generatedWith && <span className="text-xs text-foreground/50">generat amb {tree.generatedWith}</span>}
        </div>
        <p className="text-sm text-foreground/60">{tree.subject}</p>
        <Link
          href={`/tests/${id}`}
          className="w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Fer test d&apos;aquest tema →
        </Link>
      </header>

      <TopicEditor initial={tree} refs={used} />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Documents del tema</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {docs.map((d) => (
            <li key={d.documentId} className="flex gap-2">
              <span className="w-20 shrink-0 text-xs text-foreground/50">{d.role === "primary" ? "principal" : "extra"}</span>
              <Link href={`/material/${d.documentId}`} className="text-emerald-700 hover:underline dark:text-emerald-400">
                {name(d.path)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
