import { z } from "zod";
import { getMeals, mergeMealBackup, storedMealSchema } from "../meals/meal-storage";
import { healthRecordSchema } from "../health/health-schema";
import { getHealthRecords, mergeHealthBackup } from "../health/health-storage";
import { getProfile, profileSchema, restoreProfileIfMissing } from "../profile/profile-storage";

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const uniqueIds = <T extends { id: string }>(records: T[]) => new Set(records.map(record => record.id)).size === records.length;
export const backupSchema = z.object({
  app: z.literal("MomHealth"), version: z.literal(1), exportedAt: z.iso.datetime(),
  meals: z.array(storedMealSchema).max(50000).refine(uniqueIds, "Trùng mã bữa ăn."),
  health: z.array(healthRecordSchema).max(50000).refine(uniqueIds, "Trùng mã chỉ số."),
  profile: profileSchema,
});
export type Backup = z.infer<typeof backupSchema>;
export function serializeBackup(data: Backup) {
  const text = JSON.stringify(backupSchema.parse(data), null, 2);
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error("Tệp vượt quá 20 MB.");
  return text;
}
export function parseBackup(text: string): Backup {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error("Tệp vượt quá 20 MB.");
  return backupSchema.parse(JSON.parse(text.replace(/^\uFEFF/, "")));
}
export async function createBackup() {
  const [meals, health, profile] = await Promise.all([getMeals({ includeDeleted: true }), getHealthRecords(), getProfile()]);
  // Explicit allowlist: never export credentials or connection configuration.
  return backupSchema.parse({ app: "MomHealth", version: 1, exportedAt: new Date().toISOString(), meals, health, profile });
}
export async function restoreBackup(input: Backup) {
  const data = backupSchema.parse(input);
  // Preflight all stores before touching any. Each store merges under its write queue.
  await Promise.all([getMeals({ includeDeleted: true }), getHealthRecords(), getProfile()]);
  const meals = await mergeMealBackup(data.meals);
  const health = await mergeHealthBackup(data.health);
  const profile = await restoreProfileIfMissing(data.profile);
  return { meals, health, profile };
}
