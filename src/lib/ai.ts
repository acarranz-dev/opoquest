import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { isLocalMode } from "@/db";
import { extractJson, runClaude } from "@/lib/claude-cli";
import { decrypt } from "@/lib/crypto";
import { getSettings } from "@/lib/settings";

import { isModelId, type ModelId } from "@/lib/ai-models";

export { isModelId, MODELS, type ModelId } from "@/lib/ai-models";

/** Defaults: quality where content is generated once, economy for the daily tutor. */
const DEFAULTS = { content: "claude-opus-5-5", tutor: "claude-haiku-5-5" } as const;
/** Local mode runs on a Claude subscription: Sonnet keeps usage limits comfortable. */
const LOCAL_DEFAULTS = { content: "claude-sonnet-5-5", tutor: "claude-sonnet-5-5" } as const;

export const SETTING_KEYS = {
  apiKey: "anthropic_api_key",
  apiKeyHint: "anthropic_api_key_hint",
  linkedAt: "anthropic_linked_at",
  modelContent: "ai_model_content",
  modelTutor: "ai_model_tutor",
  /** Local mode: last successful check of Claude Code with the student's subscription. */
  claudeCodeLinkedAt: "claude_code_linked_at",
} as const;

export type AiConfig = {
  /** web/env = API key; claude-code = local Claude Code with the student's subscription. */
  source: "web" | "env" | "claude-code" | null;
  keyHint: string | null;
  linkedAt: string | null;
  contentModel: ModelId;
  tutorModel: ModelId;
};

export async function getAiConfig(): Promise<AiConfig> {
  const s = await getSettings(Object.values(SETTING_KEYS));
  const pick = (v: string | undefined, envVal: string | undefined, fallback: ModelId): ModelId =>
    isModelId(v) ? v : isModelId(envVal) ? envVal : fallback;
  if (isLocalMode()) {
    const linkedAt = s[SETTING_KEYS.claudeCodeLinkedAt] ?? null;
    return {
      source: linkedAt ? "claude-code" : null,
      keyHint: null,
      linkedAt,
      contentModel: pick(s[SETTING_KEYS.modelContent], undefined, LOCAL_DEFAULTS.content),
      tutorModel: pick(s[SETTING_KEYS.modelTutor], undefined, LOCAL_DEFAULTS.tutor),
    };
  }
  return {
    source: s[SETTING_KEYS.apiKey] ? "web" : process.env.ANTHROPIC_API_KEY ? "env" : null,
    keyHint: s[SETTING_KEYS.apiKeyHint] ?? null,
    linkedAt: s[SETTING_KEYS.linkedAt] ?? null,
    contentModel: pick(s[SETTING_KEYS.modelContent], process.env.AI_MODEL_CONTENT, DEFAULTS.content),
    tutorModel: pick(s[SETTING_KEYS.modelTutor], process.env.AI_MODEL_TUTOR, DEFAULTS.tutor),
  };
}

/** Client using the key linked from the web; falls back to ANTHROPIC_API_KEY / `ant auth login`. */
export async function getAnthropic(): Promise<Anthropic> {
  const s = await getSettings([SETTING_KEYS.apiKey]);
  const stored = s[SETTING_KEYS.apiKey];
  return stored ? new Anthropic({ apiKey: decrypt(stored) }) : new Anthropic();
}

export function keyHint(apiKey: string): string {
  return `${apiKey.slice(0, 7)}…${apiKey.slice(-4)}`;
}

export type TokenUsage = { input: number; output: number; cacheRead: number };

export type JsonResult<T> =
  | { ok: true; data: T; usage: TokenUsage | null }
  | { ok: false; error: string };

/**
 * Asks Claude for a JSON object matching `schema`, through the API key (web) or
 * through Claude Code with the student's subscription (local mode).
 * API errors are thrown; Claude Code errors come back as { ok: false }.
 */
export async function generateJson<T>(opts: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  model: ModelId;
  maxTokens: number;
  effort: "low" | "medium" | "high";
}): Promise<JsonResult<T>> {
  if (isLocalMode()) return generateJsonWithCli(opts);

  const client = await getAnthropic();
  const response = await client.messages.parse({
    model: opts.model,
    max_tokens: opts.maxTokens,
    system: opts.system,
    output_config: { effort: opts.effort, format: zodOutputFormat(opts.schema) },
    messages: [{ role: "user", content: opts.prompt }],
  });
  if (response.stop_reason === "refusal") return { ok: false, error: "el model ha rebutjat la petició" };
  if (response.stop_reason === "max_tokens") return { ok: false, error: "resposta tallada (max_tokens)" };
  if (!response.parsed_output) return { ok: false, error: "la resposta no tenia el format esperat" };
  const u = response.usage;
  return {
    ok: true,
    data: response.parsed_output as T,
    usage: { input: u.input_tokens, output: u.output_tokens, cacheRead: u.cache_read_input_tokens ?? 0 },
  };
}

async function generateJsonWithCli<T>(opts: { system: string; prompt: string; schema: z.ZodType<T>; model: ModelId }): Promise<JsonResult<T>> {
  const shape = JSON.stringify(z.toJSONSchema(opts.schema));
  let prompt = `${opts.system}\n\n${opts.prompt}\n\nRespon NOMÉS amb un objecte JSON vàlid que compleixi aquest JSON Schema, sense cap text abans ni després:\n${shape}`;
  // One retry: if the reply doesn't fit the schema, tell Claude what was wrong.
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await runClaude(prompt, opts.model);
    if (!result.ok) return result;
    try {
      const parsed = opts.schema.safeParse(extractJson(result.text));
      if (parsed.success) return { ok: true, data: parsed.data, usage: null };
      prompt += `\n\nLa resposta anterior no complia l'esquema (${parsed.error.message.slice(0, 500)}). Torna-la a donar, corregida.`;
    } catch {
      prompt += "\n\nLa resposta anterior no era JSON vàlid. Respon només amb el JSON.";
    }
  }
  return { ok: false, error: "Claude no ha tornat un JSON vàlid." };
}

/** Local mode: checks that Claude Code is installed and logged in (one tiny request). */
export async function checkClaudeCode() {
  return runClaude("Respon només: OK", "claude-haiku-5-5", 120_000);
}
