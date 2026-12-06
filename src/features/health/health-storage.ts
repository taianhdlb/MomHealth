import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";
import { healthEntrySchema, healthRecordSchema, healthRetractionSchema, type HealthEntry, type HealthRecord, type HealthRetraction } from "./health-schema";

const key = "momhealth.health.v1";
let pending: Promise<unknown> = Promise.resolve();
export async function getHealthRecords(): Promise<HealthRecord[]> {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? [] : z.array(healthRecordSchema).parse(JSON.parse(raw));
}
function write<T>(change: (records: HealthRecord[]) => { records: HealthRecord[]; result: T }, signal?: AbortSignal) {
  const operation = pending.then(async () => {
    const current = await getHealthRecords();
    if (signal?.aborted) throw new Error("Đã hủy đồng bộ.");
    const next = change(current);
    const valid = z.array(healthRecordSchema).parse(next.records);
    if (JSON.stringify(current) !== JSON.stringify(valid)) await AsyncStorage.setItem(key, JSON.stringify(valid));
    return next.result;
  });
  pending = operation.catch(() => undefined);
  return operation;
}
export function saveHealth(entry: HealthEntry) {
  return write((records) => ({ records: [...records, {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, createdAt: new Date().toISOString(), entry: healthEntrySchema.parse(entry),
  }], result: undefined }));
}
export function setHealthDeleted(id: string, deleted: boolean) {
  return write((records) => {
    if (!records.some((record) => record.id === id)) throw new Error("Không tìm thấy bản ghi.");
    if (!deleted && records.find(record => record.id === id)?.retractedAt) throw new Error("Không thể khôi phục chỉ số đã bị nguồn thu hồi.");
    return { records: records.map((record) => record.id === id ? { ...record, deletedAt: deleted ? new Date().toISOString() : undefined } : record), result: undefined };
  });
}
export function importHealthRecords(incoming: HealthRecord[], signal?: AbortSignal, retractions: HealthRetraction[] = []) {
  const valid = z.array(healthRecordSchema).parse(incoming);
  const withdrawn = z.array(healthRetractionSchema).parse(retractions);
  if (valid.some(record => !record.source)) throw new Error("Bản đồng bộ cần có nguồn dữ liệu.");
  return write((records) => {
    const next = [...records];
    const positions = new Map(next.map((record, index) => [record.id, index]));
    let added = 0, updated = 0;
    for (const record of valid) {
      const index = positions.get(record.id);
      if (index === undefined) { positions.set(record.id, next.length); next.push(record); added++; }
      else {
        const previous = next[index];
        if (previous.deletedAt) continue;
        if (!previous.source || previous.source.accountKey !== record.source!.accountKey || previous.source.externalId !== record.source!.externalId) throw new Error("Mã nguồn dữ liệu bị trùng.");
        if (JSON.stringify(previous.entry) !== JSON.stringify(record.entry) || previous.createdAt !== record.createdAt || previous.periodStart !== record.periodStart || previous.source.civilDate !== record.source!.civilDate || previous.source.dateOnly !== record.source!.dateOnly) {
          next[index] = record; updated++;
        }
      }
    }
    for (const removal of withdrawn) {
      const index = positions.get(removal.id);
      if (index === undefined) continue;
      const previous = next[index];
      if (!previous.source || previous.source.provider !== "fhir" || previous.source.accountKey !== removal.accountKey || previous.source.externalId !== removal.externalId) throw new Error("Mã nguồn thu hồi bị trùng.");
      if (previous.retractedAt) continue;
      next[index] = { ...previous, deletedAt: previous.deletedAt ?? removal.retractedAt, retractedAt: removal.retractedAt };
      updated++;
    }
    return { records: next, result: { added, updated } };
  }, signal);
}

export function mergeHealthBackup(incoming: HealthRecord[]) {
  const valid = z.array(healthRecordSchema).parse(incoming);
  return write(records => {
    const ids = new Set(records.map(record => record.id));
    const next = [...records];
    for (const record of valid) {
      if (ids.has(record.id)) continue;
      ids.add(record.id); next.push(record);
    }
    return { records: next, result: next.length - records.length };
  });
}
