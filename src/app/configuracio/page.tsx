import Link from "next/link";
import { connection } from "next/server";
import { isDbConfigured, isLocalMode } from "@/db";
import { getAiConfig } from "@/lib/ai";
import { DbNotice } from "../material/db-notice";
import { skipClaude } from "./actions";
import { ClaudeCodeCheck, LinkForm, ModelsForm, UnlinkButton, UnlinkClaudeCodeButton } from "./forms";

export const metadata = { title: "Configuració — OpoQuest" };

export default async function ConfigPage({ searchParams }: PageProps<"/configuracio">) {
  await connection();
  if (!isDbConfigured()) return <DbNotice />;
  const config = await getAiConfig();
  const local = isLocalMode();
  const linked = local ? config.source === "claude-code" : config.source === "web";
  const welcome = (await searchParams).benvinguda !== undefined;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          ← OpoQuest
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">{welcome && !linked ? "Benvingut a OpoQuest" : "Configuració"}</h1>
        {welcome && !linked && (
          <p className="text-foreground/75">
            Abans de començar, enllaça el teu compte {local ? "de Claude" : "d'Anthropic"}. És el que fa funcionar el preparador: el pla
            d&apos;estudi, els temes, les preguntes i el professor. Només cal fer-ho una vegada.
          </p>
        )}
      </header>

      {linked && (
        <Link
          href="/pla"
          className="w-fit rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Anar al meu pla d&apos;estudi →
        </Link>
      )}

      {local ? (
        <>
      <section className="flex flex-col gap-4 rounded-2xl border border-foreground/10 p-6">
        <h2 className="text-xl font-semibold">Enllaçar amb Claude</h2>
        {linked ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm dark:bg-emerald-900/30">
            <span>
              ✅ Enllaçat amb la teva subscripció de Claude
              {config.linkedAt && ` · ${new Date(config.linkedAt).toLocaleDateString("ca-ES")}`}
            </span>
            <UnlinkClaudeCodeButton />
          </div>
        ) : (
          <p className="text-sm text-foreground/70">
            OpoQuest fa servir Claude Code, que s&apos;instal·la en aquest ordinador i treballa amb la teva subscripció de
            Claude (Pro o superior). Tot el que fas es desa en aquest ordinador.
          </p>
        )}
        <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/70">
          <li>
            Si encara no en tens, fes-te un compte a{" "}
            <a href="https://claude.ai" target="_blank" rel="noreferrer" className="underline">
              claude.ai
            </a>{" "}
            i contracta el pla Pro.
          </li>
          <li>
            Instal·la Claude Code: obre <strong>PowerShell</strong> i enganxa{" "}
            <code className="rounded bg-foreground/10 px-1 font-mono">irm https://claude.ai/install.ps1 | iex</code>
          </li>
          <li>
            Tanca i torna a obrir PowerShell, escriu <code className="rounded bg-foreground/10 px-1 font-mono">claude</code> i
            prem Enter. Tria <em>«Claude account with subscription»</em> i inicia la sessió al navegador amb el teu compte.
            Quan acabi, pots tancar PowerShell.
          </li>
          <li>Torna aquí i prem el botó. Es fa una petició molt petita per comprovar que tot funciona.</li>
        </ol>
        <ClaudeCodeCheck linked={linked} />
        {!linked && (
          <form action={skipClaude}>
            <button type="submit" className="text-sm text-foreground/60 hover:underline">
              Continuar sense IA de moment (el pla es farà només amb l&apos;ordre del temari)
            </button>
          </form>
        )}
      </section>

        </>
      ) : (
        <>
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
            i crea&apos;t un compte amb el teu correu (és independent de la subscripció de claude.ai).
          </li>
          <li>A Billing, posa una targeta i carrega saldo (amb 5–10 $ n&apos;hi ha per començar).</li>
          <li>Recomanat: a Limits, posa un límit de despesa mensual perquè mai et passis.</li>
          <li>
            A API Keys, crea una clau (per exemple «OpoQuest»), copia-la —comença per <code className="font-mono">sk-ant-</code>
            i només es mostra una vegada— i enganxa-la aquí. Es comprova i es desa xifrada.
          </li>
        </ol>
        <LinkForm linked={linked} />
        {!linked && (
          <form action={skipClaude}>
            <button type="submit" className="text-sm text-foreground/60 hover:underline">
              Continuar sense IA de moment (el pla es farà només amb l&apos;ordre del temari)
            </button>
          </form>
        )}
      </section>

        </>
      )}

      <section className="flex flex-col gap-4 rounded-2xl border border-foreground/10 p-6">
        <h2 className="text-xl font-semibold">Models de IA</h2>
        <ModelsForm content={config.contentModel} tutor={config.tutorModel} />
      </section>
    </main>
  );
}
