import Anthropic from "@anthropic-ai/sdk";
import { decrypt } from "@/lib/crypto";
import { getSettings } from "@/lib/settings";

import { isModelId, type ModelId } from "@/lib/ai-models";

export { isModelId, MODELS, type ModelId } from "@/lib/ai-models";

/** Defaults: quality where content is generated once, economy for the daily tutor. */
const DEFAULTS = { content: "claude-opus-5-5", tutor: "claude-haiku-5-5" } as const;

export const SETTING_KEYS = {
  apiKey: "anthropic_api_key",
  apiKeyHint: "anthropic_api_key_hint",
  linkedAt: "anthropic_linked_at",
  modelContent: "ai_model_content",
  modelTutor: "ai_model_tutor",
} as const;

export type AiConfig = {
  source: "web" | "env" | null;
  keyHint: string | null;
  linkedAt: string | null;
  contentModel: ModelId;
  tutorModel: ModelId;
};

export async function getAiConfig(): Promise<AiConfig> {
  const s = await getSettings(Object.values(SETTING_KEYS));
  const pick = (v: string | undefined, envVal: string | undefined, fallback: ModelId): ModelId =>
    isModelId(v) ? v : isModelId(envVal) ? envVal : fallback;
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
