import { z } from "zod";
import { accountKey, type HealthConnection } from "./connection-schema";
import { healthRecordSchema, type HealthEntry, type HealthRecord, type HealthRetraction } from "./health-schema";

export class HealthApiError extends Error {
  constructor(message: string, public status?: number) { super(message); }
}
export type HealthImport = { records: HealthRecord[]; skipped: number; warnings: string[]; retractions?: HealthRetraction[] };
const retraction = z.object({ resourceType: z.literal("Observation"), id: z.string().min(1), status: z.enum(["entered-in-error", "cancelled"]), subject: z.object({ reference: z.string() }) });
const timestamp = z.iso.datetime({ offset: true });
const quantity = z.object({ value: z.number().finite(), code: z.string().optional(), unit: z.string().optional() });
const coding = z.object({ coding: z.array(z.object({ system: z.string().optional(), code: z.string().optional() })).optional() });
const observation = z.object({
  resourceType: z.literal("Observation"), id: z.string().min(1), status: z.string(), code: coding,
  subject: z.object({ reference: z.string() }), effectiveDateTime: timestamp.optional(),
  effectivePeriod: z.object({ start: timestamp.optional(), end: timestamp.optional() }).optional(),
  valueQuantity: quantity.optional(), component: z.array(z.object({ code: coding, valueQuantity: quantity.optional() })).optional(),
});
const bundle = z.object({ resourceType: z.literal("Bundle"), type: z.literal("searchset"),
  entry: z.array(z.object({ resource: z.unknown().optional() })).max(1000).optional(),
  link: z.array(z.object({ relation: z.string(), url: z.string() })).optional(),
});
const date = z.object({ year: z.number().int().min(1900).max(9999), month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(31) });
const civil = z.object({ date });
const integer = z.union([z.number(), z.string().regex(/^\d+$/)]).transform(Number).pipe(z.number().int().nonnegative());
const googlePoint = z.object({ name: z.string().min(1),
  dailyRestingHeartRate: z.object({ date, beatsPerMinute: integer }).optional(),
  weight: z.object({ sampleTime: z.object({ physicalTime: timestamp }), weightGrams: z.number().finite() }).optional(),
  sleep: z.object({ interval: z.object({ startTime: timestamp, endTime: timestamp }), summary: z.object({ minutesAsleep: integer }) }).optional(),
});
const googleList = z.object({ dataPoints: z.array(z.unknown()).max(1000).optional(), nextPageToken: z.string().optional() });
const googleRollup = z.object({ rollupDataPoints: z.array(z.unknown()).max(1000).optional() });
const stepRollup = z.object({ civilStartTime: civil, civilEndTime: civil, steps: z.object({ countSum: integer }).optional() });

async function request(url: string, token: string, signal: AbortSignal, body?: unknown) {
  let response: Response;
  try {
    response = await fetch(url, { method: body ? "POST" : "GET", signal, redirect: "error",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (signal.aborted) throw new HealthApiError("Kết nối quá thời gian hoặc đã bị hủy. Dữ liệu đã lưu không bị thay đổi.");
    throw new HealthApiError("Không kết nối được nguồn dữ liệu. Kiểm tra mạng, địa chỉ API và quyền CORS nếu dùng web.");
  }
  if (!response.ok) {
    const messages: Record<number, string> = {
      401: "Token đã hết hạn hoặc không hợp lệ. Hãy cập nhật access token.",
      403: "Nguồn chưa cấp đủ quyền đọc. Kiểm tra các quyền của access token.",
      429: "Nguồn đang giới hạn lượt truy cập. Hãy thử lại sau.",
    };
    throw new HealthApiError(messages[response.status] ?? `Nguồn dữ liệu trả lỗi HTTP ${response.status}. Hãy thử lại sau.`, response.status);
  }
  try { return await response.json() as unknown; }
  catch { throw new HealthApiError("Nguồn trả dữ liệu không phải JSON hợp lệ."); }
}
function calendarDate(value: z.infer<typeof date>) {
  const day = new Date(value.year, value.month - 1, value.day);
  if (day.getFullYear() !== value.year || day.getMonth() !== value.month - 1 || day.getDate() !== value.day) throw new Error("Ngày không hợp lệ.");
  return day;
}
function localDate(value: Date) { return { year: value.getFullYear(), month: value.getMonth() + 1, day: value.getDate() }; }
function dateText(value: Date) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`; }
function imported(connection: HealthConnection, externalId: string, createdAt: string, entry: HealthEntry, now: Date, periodStart?: string, dateOnly?: boolean) {
  const key = accountKey(connection);
  return healthRecordSchema.parse({ id: `import:${encodeURIComponent(key)}:${encodeURIComponent(externalId)}`, createdAt: new Date(createdAt).toISOString(), entry,
    source: { provider: connection.provider, accountKey: key, externalId, syncedAt: now.toISOString(), dateOnly,
      ...(dateOnly ? { civilDate: dateText(new Date(createdAt)) } : {}),
    },
    ...(periodStart ? { periodStart: new Date(periodStart).toISOString() } : {}),
  });
}
function hasCode(value: z.infer<typeof coding>, code: string) {
  return value.coding?.some(item => item.system === "http://loinc.org" && item.code === code) ?? false;
}
function unit(value: z.infer<typeof quantity>) { return value.code ?? value.unit; }
export function parseFhirObservation(resource: unknown, connection: HealthConnection, now = new Date()): HealthRecord | null {
  const result = observation.safeParse(resource);
  if (!result.success) return null;
  const value = result.data;
  if (!["final", "amended", "corrected"].includes(value.status)) return null;
  const reference = value.subject.reference;
  if (reference !== `Patient/${connection.patientId}` && reference !== `${connection.endpoint.replace(/\/+$/, "")}/Patient/${connection.patientId}`) return null;
  const measuredAt = value.effectiveDateTime ?? value.effectivePeriod?.end;
  if (!measuredAt) return null;
  let entry: HealthEntry | undefined;
  if (hasCode(value.code, "85354-9") || hasCode(value.code, "55284-4")) {
    const systolic = value.component?.find(item => hasCode(item.code, "8480-6"))?.valueQuantity;
    const diastolic = value.component?.find(item => hasCode(item.code, "8462-4"))?.valueQuantity;
    if (systolic && diastolic && ["mm[Hg]", "mmHg"].includes(unit(systolic) ?? "") && ["mm[Hg]", "mmHg"].includes(unit(diastolic) ?? ""))
      entry = { kind: "pressure", systolic: systolic.value, diastolic: diastolic.value, notes: "" };
  } else if (value.valueQuantity) {
    const q = value.valueQuantity;
    if (["2339-0", "2345-7", "15074-8"].some(code => hasCode(value.code, code)) && (unit(q) === "mg/dL" || unit(q) === "mmol/L"))
      entry = { kind: "glucose", value: q.value, unit: unit(q) as "mg/dL" | "mmol/L", context: "other", notes: "" };
    else if (hasCode(value.code, "8867-4") && ["/min", "{beats}/min", "bpm"].includes(unit(q) ?? "")) entry = { kind: "heart", value: q.value, resting: false, notes: "" };
    else if (hasCode(value.code, "29463-7") && ["kg", "g", "[lb_av]"].includes(unit(q) ?? "")) entry = { kind: "weight", value: q.value * (unit(q) === "g" ? 0.001 : unit(q) === "[lb_av]" ? 0.45359237 : 1), notes: "" };
    else if (["59408-5", "2708-6"].some(code => hasCode(value.code, code)) && unit(q) === "%") entry = { kind: "oxygen", value: q.value, notes: "" };
  }
  if (!entry) return null;
  try { return imported(connection, value.id, measuredAt, entry, now, value.effectivePeriod?.start); }
  catch { return null; }
}
async function fetchFhir(connection: HealthConnection, signal: AbortSignal, now: Date, since: Date): Promise<HealthImport> {
  const base = new URL(`${connection.endpoint.replace(/\/+$/, "")}/`);
  let url: URL | undefined = new URL("Observation", base);
  url.searchParams.set("patient", connection.patientId);
  url.searchParams.set("date", `ge${since.toISOString()}`);
  url.searchParams.set("_count", "100");
  url.searchParams.set("_sort", "-date");
  const records: HealthRecord[] = [];
  const retractions: HealthRetraction[] = [];
  const visited = new Set<string>();
  let skipped = 0;
  for (let page = 0; url && page < 20; page++) {
    if (visited.has(url.href)) throw new HealthApiError("Nguồn FHIR trả vòng lặp phân trang. Chưa ghi dữ liệu mới.");
    visited.add(url.href);
    const parsed = bundle.safeParse(await request(url.href, connection.token, signal));
    if (!parsed.success) throw new HealthApiError("Nguồn không trả Bundle FHIR R4 hợp lệ. Chưa ghi dữ liệu mới.");
    for (const item of parsed.data.entry ?? []) {
      const withdrawn = retraction.safeParse(item.resource);
      if (withdrawn.success && [
        `Patient/${connection.patientId}`, `${connection.endpoint.replace(/\/+$/, "")}/Patient/${connection.patientId}`,
      ].includes(withdrawn.data.subject.reference)) {
        const key = accountKey(connection);
        retractions.push({ id: `import:${encodeURIComponent(key)}:${encodeURIComponent(withdrawn.data.id)}`,
          accountKey: key, externalId: withdrawn.data.id, retractedAt: now.toISOString() });
        continue;
      }
      const record = parseFhirObservation(item.resource, connection, now);
      if (record && new Date(record.createdAt) >= since && new Date(record.createdAt) <= now) records.push(record);
      else skipped++;
    }
    const next = parsed.data.link?.find(item => item.relation === "next")?.url;
    if (next) {
      const nextUrl: URL = new URL(next, url);
      if (nextUrl.origin !== base.origin || !nextUrl.pathname.startsWith(base.pathname) || nextUrl.username || nextUrl.password || nextUrl.hash)
        throw new HealthApiError("Đã chặn liên kết phân trang ra ngoài máy chủ FHIR để bảo vệ token.");
      url = nextUrl;
    } else url = undefined;
  }
  if (url) throw new HealthApiError("Nguồn có quá nhiều bản ghi trong 30 ngày. Chưa ghi dữ liệu mới; cần API hỗ trợ lọc phù hợp.");
  return { records, skipped, warnings: retractions.length ? [`Nguồn đã thu hồi ${retractions.length} chỉ số; các bản đã nhập tương ứng được chuyển vào mục Đã xóa.`] : [], retractions };
}
async function fetchGoogle(connection: HealthConnection, signal: AbortSignal, now: Date, since: Date): Promise<HealthImport> {
  const records: HealthRecord[] = [];
  const warnings: string[] = [];
  let skipped = 0;
  let success = 0;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const jobs = [
    { type: "steps", label: "Bước chân", field: "" },
    { type: "daily-resting-heart-rate", label: "Nhịp tim khi nghỉ", field: `dailyRestingHeartRate.date >= "${dateText(since)}"` },
    { type: "weight", label: "Cân nặng", field: `weight.sample_time.physical_time >= "${since.toISOString()}"` },
    { type: "sleep", label: "Giấc ngủ", field: `sleep.interval.end_time >= "${since.toISOString()}"` },
  ];
  for (const job of jobs) {
    const jobRecords: HealthRecord[] = [];
    try {
      const base = `https://health.googleapis.com/v4/users/me/dataTypes/${job.type}/dataPoints`;
      if (job.type === "steps") {
        const response = googleRollup.parse(await request(`${base}:dailyRollUp`, connection.token, signal, {
          range: { start: { date: localDate(since) }, end: { date: localDate(tomorrow) } }, windowSizeDays: 1, pageSize: 100,
        }));
        for (const raw of response.rollupDataPoints ?? []) {
          const parsed = stepRollup.safeParse(raw);
          if (!parsed.success) { skipped++; continue; }
          if (!parsed.data.steps) continue;
          try {
            const day = calendarDate(parsed.data.civilStartTime.date);
            if (day < since || day > now) { skipped++; continue; }
            jobRecords.push(imported(connection, `steps:${dateText(day)}`, day.toISOString(), { kind: "steps", value: parsed.data.steps.countSum, notes: "Tổng bước trong ngày, đã hợp nhất các nguồn." }, now, day.toISOString(), true));
          } catch { skipped++; }
        }
      } else {
        let pageToken = "";
        const visited = new Set<string>();
        for (let page = 0; page < 20; page++) {
          const url = new URL(base);
          url.searchParams.set("filter", job.field);
          url.searchParams.set("pageSize", job.type === "sleep" ? "25" : "100");
          if (pageToken) url.searchParams.set("pageToken", pageToken);
          const response = googleList.parse(await request(url.href, connection.token, signal));
          for (const raw of response.dataPoints ?? []) {
            const parsed = googlePoint.safeParse(raw);
            if (!parsed.success) { skipped++; continue; }
            const point = parsed.data;
            try {
              let record: HealthRecord | undefined;
              if (point.dailyRestingHeartRate) {
                const value = point.dailyRestingHeartRate;
                record = imported(connection, point.name, calendarDate(value.date).toISOString(), { kind: "heart", value: value.beatsPerMinute, resting: true, notes: "" }, now, undefined, true);
              } else if (point.weight) record = imported(connection, point.name, point.weight.sampleTime.physicalTime, { kind: "weight", value: point.weight.weightGrams / 1000, notes: "" }, now);
              else if (point.sleep) record = imported(connection, point.name, point.sleep.interval.endTime, { kind: "sleep", value: point.sleep.summary.minutesAsleep, notes: "" }, now, point.sleep.interval.startTime);
              if (record && new Date(record.createdAt) >= since && new Date(record.createdAt) <= now) jobRecords.push(record);
              else skipped++;
            } catch { skipped++; }
          }
          pageToken = response.nextPageToken ?? "";
          if (!pageToken) break;
          if (visited.has(pageToken)) throw new HealthApiError("Nguồn trả vòng lặp phân trang.");
          visited.add(pageToken);
        }
        if (pageToken) throw new HealthApiError("Nguồn có quá nhiều bản ghi, chưa lấy đủ dữ liệu.");
      }
      records.push(...jobRecords);
      success++;
    } catch (error) {
      if (signal.aborted || error instanceof HealthApiError && (error.status === 401 || error.status === 429)) throw error;
      warnings.push(`${job.label}: ${error instanceof HealthApiError ? error.message : "Nguồn trả định dạng không hợp lệ."}`);
    }
  }
  if (!success) throw new HealthApiError(warnings.join("\n") || "Chưa lấy được dữ liệu từ Google Health.");
  return { records, skipped, warnings };
}
export async function fetchHealthData(connection: HealthConnection, signal: AbortSignal, now = new Date()): Promise<HealthImport> {
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  return connection.provider === "fhir" ? fetchFhir(connection, signal, now, since) : fetchGoogle(connection, signal, now, since);
}
