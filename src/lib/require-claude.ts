import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isDbConfigured } from "@/db";
import { getAiConfig } from "@/lib/ai";

/** Set when the student chooses to continue without AI for now. */
export const SKIP_CLAUDE_COOKIE = "opoquest_skip_claude";

/** Sends the student to the welcome screen to link Claude when no API key is set. */
export async function requireClaude(): Promise<void> {
  if (!isDbConfigured()) return;
  if ((await cookies()).get(SKIP_CLAUDE_COOKIE)) return;
  const { source } = await getAiConfig();
  if (!source) redirect("/configuracio?benvinguda=1");
}
