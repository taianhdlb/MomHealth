import { z } from "zod";

export const glucoseContexts = { fasting: "Lúc đói", before: "Trước ăn", after: "Sau ăn 2 giờ", other: "Khác / không rõ" } as const;
const note = z.string().trim().max(300);
// Giới hạn định dạng lưu trữ, không phải khoảng chỉ số khỏe mạnh.
export const healthEntrySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pressure"), systolic: z.number().int().positive().max(999),
    diastolic: z.number().int().positive().max(999), pulse: z.number().int().positive().max(999).optional(), notes: note }),
  z.object({ kind: z.literal("glucose"), value: z.number().positive().max(9999), unit: z.enum(["mmol/L", "mg/dL"]),
    context: z.enum(["fasting", "before", "after", "other"]), notes: note }),
  z.object({ kind: z.literal("heart"), value: z.number().positive().max(999), resting: z.boolean(), notes: note }),
  z.object({ kind: z.literal("weight"), value: z.number().positive().max(1000), notes: note }),
  z.object({ kind: z.literal("oxygen"), value: z.number().positive().max(100), notes: note }),
  z.object({ kind: z.literal("steps"), value: z.number().int().nonnegative().max(1000000), notes: note }),
  z.object({ kind: z.literal("sleep"), value: z.number().nonnegative().max(1440), notes: note }),
]).refine((entry) => entry.kind !== "pressure" || entry.systolic > entry.diastolic, "Kiểm tra lại: tâm thu cần lớn hơn tâm trương.");
export type HealthEntry = z.infer<typeof healthEntrySchema>;
export const healthRecordSchema = z.object({
  id: z.string().min(1), createdAt: z.iso.datetime(), deletedAt: z.iso.datetime().optional(), entry: healthEntrySchema,
  retractedAt: z.iso.datetime().optional(),
  source: z.object({ provider: z.enum(["google-health", "fhir"]), accountKey: z.string().min(1), externalId: z.string().min(1), syncedAt: z.iso.datetime(), dateOnly: z.boolean().optional(), civilDate: z.iso.date().optional() }).optional(),
  periodStart: z.iso.datetime().optional(),
}).refine(record => !record.retractedAt || !!(record.deletedAt && record.source), "Bản bị nguồn thu hồi phải được đánh dấu đã xóa.");
export type HealthRecord = z.infer<typeof healthRecordSchema>;
export const healthRetractionSchema = z.object({
  id: z.string().min(1), accountKey: z.string().min(1), externalId: z.string().min(1), retractedAt: z.iso.datetime(),
});
export type HealthRetraction = z.infer<typeof healthRetractionSchema>;
// Daily rollups are calendar dates, not instants. Keep their day when the device changes timezone.
export function healthRecordDate(record: HealthRecord): Date {
  const civilDate = record.source?.dateOnly ? record.source.civilDate ??
    (record.entry.kind === "steps" ? record.source.externalId.match(/^steps:(\d{4}-\d{2}-\d{2})$/)?.[1] : undefined) : undefined;
  if (civilDate && z.iso.date().safeParse(civilDate).success) {
    const [year, month, day] = civilDate.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }
  return new Date(record.createdAt);
}
export function latestHealth(records: HealthRecord[], kind: HealthEntry["kind"]) {
  return records.filter((record) => !record.deletedAt && record.entry.kind === kind)
    .sort((a, b) => healthRecordDate(b).getTime() - healthRecordDate(a).getTime())[0];
}
export const healthLabels = { pressure: "Huyết áp", glucose: "Đường huyết", heart: "Nhịp tim", weight: "Cân nặng", oxygen: "SpO₂", steps: "Bước chân", sleep: "Giấc ngủ" } as const;
export const healthIcons = { pressure: "heart-pulse", glucose: "water-outline", heart: "heart-outline", weight: "scale-bathroom", oxygen: "lungs", steps: "walk", sleep: "weather-night" } as const;
export function healthValue(entry: HealthEntry) {
  if (entry.kind === "pressure") return `${entry.systolic} / ${entry.diastolic} mmHg`;
  if (entry.kind === "glucose") return `${entry.value.toLocaleString("vi-VN")} ${entry.unit}`;
  if (entry.kind === "sleep") { const minutes = Math.round(entry.value); return `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`; }
  const units = { heart: "bpm", weight: "kg", oxygen: "%", steps: "bước" };
  return `${entry.value.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} ${units[entry.kind]}`;
}
export function healthDetail(entry: HealthEntry) {
  if (entry.kind === "pressure") return entry.pulse ? `Nhịp tim: ${entry.pulse} bpm` : "Chưa ghi nhịp tim";
  if (entry.kind === "glucose") return glucoseContexts[entry.context];
  if (entry.kind === "heart") return entry.resting ? "Nhịp tim khi nghỉ" : "Nhịp tim tại thời điểm đo";
  if (entry.kind === "sleep") return "Thời gian ngủ thực tế của phiên ngủ";
  if (entry.kind === "steps") return "Số bước theo khoảng ghi nhận của nguồn";
  return "Giá trị do nguồn cung cấp";
}
export function healthSource(record: HealthRecord) {
  return record.source ? record.source.provider === "fhir" ? "FHIR" : "Google Health · Fitbit" : "Nhập thủ công";
}
