export const MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 — màxima qualitat ($4 / $20 per milió de tokens)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 — equilibri ($2 / $10)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 — molt econòmic ($0,10 / $0,50)" },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];

export function isModelId(value: unknown): value is ModelId {
  return MODELS.some((m) => m.id === value);
}
