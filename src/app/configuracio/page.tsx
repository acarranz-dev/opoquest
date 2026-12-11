import Link from "next/link";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { getAiConfig } from "@/lib/ai";
import { DbNotice } from "../material/db-notice";
import { LinkForm, ModelsForm, UnlinkButton } from "./forms";

export const metadata = { title: "Configuració — OpoQuest" };

export default async function ConfigPage() {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;
  const config = await getAiConfig();
  const linked = config.source === "web";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← OpoQuest
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Configuració</h1>
      </header>

      <section className="flex flex-col gap-4 rounded-2xl border border-foreground/10 p-6">
        <h2 className="text-xl font-semibold">Enllaçar amb Claude</h2>
        {linked ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm dark:bg-emerald-900/30">
            <span>
              ✅ Enllaçat amb la clau <code className="font-mono">{config.keyHint}</code>
              {config.linkedAt && ` · ${new Date(config.linkedAt).toLocaleDateString("ca-ES")}`}
            </span>
            <UnlinkButton />
          </div>
        ) : config.source === "env" ? (
          <p className="text-sm text-foreground/70">
            S&apos;està fent servir la clau del servidor (<code className="font-mono">ANTHROPIC_API_KEY</code>). Pots
            enllaçar-ne una des d&apos;aquí perquè tingui prioritat.
          </p>
        ) : (
          <p className="text-sm text-foreground/70">
            Encara no hi ha cap compte de Claude enllaçat. Sense això, la IA (temes, preguntes, professor) no funciona.
          </p>
        )}
        <ol className="list-decimal space-y-1 pl-5 text-sm text-foreground/70">
          <li>
            Entra a{" "}
            <a href="https://console.anthropic.com" target="_blank" rel="noreferrer" className="underline">
              console.anthropic.com
            </a>{" "}
            (compte de consola, independent de la subscripció de claude.ai).
          </li>
          <li>A Billing, afegeix crèdit o enllaça-hi els crèdits d&apos;API del pla Max.</li>
          <li>A API Keys, crea una clau i enganxa-la aquí. Es comprova i es desa xifrada.</li>
        </ol>
        <LinkForm linked={linked} />
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-foreground/10 p-6">
        <h2 className="text-xl font-semibold">Models de IA</h2>
        <ModelsForm content={config.contentModel} tutor={config.tutorModel} />
      </section>
    </main>
  );
}
