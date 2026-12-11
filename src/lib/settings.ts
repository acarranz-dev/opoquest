import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

const { settings } = schema;

export async function getSettings(keys: string[]): Promise<Record<string, string>> {
  const rows = await getDb().select().from(settings);
  return Object.fromEntries(rows.filter((r) => keys.includes(r.key)).map((r) => [r.key, r.value]));
}

export async function setSetting(key: string, value: string): Promise<void> {
  await getDb()
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

export async function deleteSettings(keys: string[]): Promise<void> {
  for (const key of keys) await getDb().delete(settings).where(eq(settings.key, key));
}
