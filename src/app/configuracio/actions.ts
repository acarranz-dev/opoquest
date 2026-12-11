"use server";

import Anthropic from "@anthropic-ai/sdk";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkClaudeCode, getAiConfig, isModelId, keyHint, SETTING_KEYS } from "@/lib/ai";
import { encrypt } from "@/lib/crypto";
import { SKIP_CLAUDE_COOKIE } from "@/lib/require-claude";
import { deleteSettings, setSetting } from "@/lib/settings";

export type ActionState = { ok: boolean; message: string } | null;

/** Checks the key against the API (model access + one tiny request) and stores it encrypted. */
export async function linkClaude(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(apiKey)) {
    return { ok: false, message: "Això no sembla una clau d'API d'Anthropic (comença per sk-ant-)." };
  }

  const client = new Anthropic({ apiKey, maxRetries: 0 });
  try {
    const { contentModel, tutorModel } = await getAiConfig();
    await client.models.retrieve(contentModel);
    await client.models.retrieve(tutorModel);
    // A tiny request on the cheapest model proves billing works (costs a fraction of a cent).
    await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 64,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "Respon només: OK" }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return { ok: false, message: "La clau no és vàlida o s'ha revocat." };
    }
    if (error instanceof Anthropic.PermissionDeniedError) {
      return { ok: false, message: "La clau no té permís per fer servir aquests models." };
    }
    if (error instanceof Anthropic.NotFoundError) {
      return { ok: false, message: "Algun dels models triats no està disponible per a aquest compte." };
    }
    if (error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message)) {
      return { ok: false, message: "La clau és vàlida però el compte no té saldo. Afegeix crèdit a la consola d'Anthropic." };
    }
    if (error instanceof Anthropic.RateLimitError) {
      return { ok: false, message: "Límit de peticions superat. Torna-ho a provar d'aquí a un moment." };
    }
    if (error instanceof Anthropic.APIError) {
      return { ok: false, message: `Error de l'API d'Anthropic (${error.status ?? "?"}): ${error.message}` };
    }
    return { ok: false, message: "No s'ha pogut connectar amb Anthropic. Revisa la connexió i torna-ho a provar." };
  }

  await setSetting(SETTING_KEYS.apiKey, encrypt(apiKey));
  await setSetting(SETTING_KEYS.apiKeyHint, keyHint(apiKey));
  await setSetting(SETTING_KEYS.linkedAt, new Date().toISOString());
  (await cookies()).delete(SKIP_CLAUDE_COOKIE);
  refresh();
  return { ok: true, message: "Claude enllaçat correctament." };
}

export async function unlinkClaude(): Promise<void> {
  await deleteSettings([SETTING_KEYS.apiKey, SETTING_KEYS.apiKeyHint, SETTING_KEYS.linkedAt]);
  refresh();
}

export async function saveModels(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const content = formData.get("contentModel");
  const tutor = formData.get("tutorModel");
  if (!isModelId(content) || !isModelId(tutor)) {
    return { ok: false, message: "Model no vàlid." };
  }
  await setSetting(SETTING_KEYS.modelContent, content);
  await setSetting(SETTING_KEYS.modelTutor, tutor);
  refresh();
  return { ok: true, message: "Models desats." };
}

/** Lets the student use the app without AI for a week before asking again. */
export async function skipClaude(): Promise<void> {
  (await cookies()).set(SKIP_CLAUDE_COOKIE, "1", { maxAge: 7 * 24 * 3600, httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/pla");
}

/** Local mode: checks Claude Code with the student's subscription and remembers it worked. */
export async function linkClaudeCode(_prev: ActionState): Promise<ActionState> {
  const result = await checkClaudeCode();
  if (!result.ok) return { ok: false, message: result.error };
  await setSetting(SETTING_KEYS.claudeCodeLinkedAt, new Date().toISOString());
  (await cookies()).delete(SKIP_CLAUDE_COOKIE);
  refresh();
  return { ok: true, message: "Claude enllaçat correctament amb la teva subscripció." };
}

export async function unlinkClaudeCode(): Promise<void> {
  await deleteSettings([SETTING_KEYS.claudeCodeLinkedAt]);
  refresh();
}
