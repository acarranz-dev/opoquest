import { requireClaude } from "@/lib/require-claude";

/** Renders nothing; redirects to the welcome screen if Claude is not linked yet. */
export async function ClaudeGate() {
  await requireClaude();
  return null;
}
