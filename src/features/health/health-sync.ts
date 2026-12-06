import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";
import { z } from "zod";
import { connectionSchema, type HealthConnection } from "./connection-schema";
import { fetchHealthData, HealthApiError } from "./health-api";
import { importHealthRecords } from "./health-storage";

const key = "momhealth.health.connection.v1";
const savedSchema = z.object({ connection: connectionSchema, lastSyncedAt: z.iso.datetime().nullable() });
export type SyncState = {
  ready: boolean; busy: boolean; connection: Omit<HealthConnection, "token" | "consent"> | null;
  lastSyncedAt: string | null; error: string; message: string; warnings: string[]; revision: number;
};
const initialState: SyncState = { ready: false, busy: false, connection: null, lastSyncedAt: null, error: "", message: "", warnings: [], revision: 0 };
let state = initialState;
let connection: HealthConnection | null = null;
let initialization: Promise<void> | undefined;
let inFlight: Promise<void> | undefined;
let controller: AbortController | undefined;
let generation = 0;
let lastAttempt = 0;
let authenticationExpired = false;
let changing = false;
const listeners = new Set<() => void>();
function update(change: Partial<SyncState>) { state = { ...state, ...change }; listeners.forEach(listener => listener()); }
function publicConnection(value: HealthConnection) { const { token, consent, ...publicValue } = value; return publicValue; }
export function getSyncState() { return state; }
export function getServerSyncState() { return initialState; }
export function subscribeSync(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
async function persist(value: HealthConnection | null, lastSyncedAt: string | null) {
  if (Platform.OS === "web") return;
  if (value) await SecureStore.setItemAsync(key, JSON.stringify({ connection: value, lastSyncedAt }));
  else await SecureStore.deleteItemAsync(key);
}
export function initializeHealthSync() {
  initialization ??= (async () => {
    try {
      const raw = Platform.OS === "web" ? null : await SecureStore.getItemAsync(key);
      if (raw) {
        const saved = savedSchema.parse(JSON.parse(raw));
        connection = saved.connection;
        update({ connection: publicConnection(connection), lastSyncedAt: saved.lastSyncedAt });
      }
    } catch { update({ error: "Chưa đọc được kết nối đã lưu. Hãy nhập lại thông tin hoặc ngắt kết nối để thử lại." }); }
    finally { update({ ready: true }); }
  })();
  return initialization;
}
export async function connectHealth(input: unknown) {
  const valid = connectionSchema.parse(input);
  await initializeHealthSync();
  if (changing || state.busy) throw new Error("Một thao tác kết nối đang chạy. Hãy đợi hoàn tất.");
  changing = true;
  update({ busy: true });
  try {
    await persist(valid, null);
    generation++;
    connection = valid;
    lastAttempt = 0;
    authenticationExpired = false;
    update({ connection: publicConnection(valid), lastSyncedAt: null, error: "", warnings: [], message: "Đã lưu kết nối. Đang kiểm tra nguồn dữ liệu…" });
  } finally { changing = false; update({ busy: false }); }
  await syncHealth("manual");
}
export async function disconnectHealth() {
  await initializeHealthSync();
  if (changing) throw new Error("Đang lưu kết nối. Hãy đợi hoàn tất.");
  changing = true;
  generation++;
  controller?.abort();
  update({ busy: true });
  try {
    await inFlight;
    await persist(null, null);
    connection = null;
    authenticationExpired = false;
    update({ connection: null, lastSyncedAt: null, error: "", warnings: [], message: "Đã ngắt kết nối và xóa token. Nhật ký đã đồng bộ vẫn được giữ lại." });
  } finally { changing = false; update({ busy: false }); }
}
export async function setAutomaticSync(enabled: boolean) {
  await initializeHealthSync();
  if (!connection || state.busy || changing) return;
  changing = true;
  update({ busy: true });
  try {
    const next = { ...connection, autoSync: enabled };
    await persist(next, state.lastSyncedAt);
    connection = next;
    update({ connection: publicConnection(next), error: "" });
  } finally { changing = false; update({ busy: false }); }
}
export function syncHealth(mode: "manual" | "auto" = "manual"): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    await initializeHealthSync();
    if (!connection || changing) return;
    if (mode === "auto" && (!connection.autoSync || authenticationExpired || AppState.currentState === "background" || AppState.currentState === "inactive" || Date.now() - lastAttempt < 15 * 60 * 1000)) return;
    const current = connection;
    const requestGeneration = generation;
    const abort = new AbortController();
    controller = abort;
    const timeout = setTimeout(() => abort.abort(), 60000);
    lastAttempt = Date.now();
    update({ busy: true, error: "", message: "", warnings: [] });
    try {
      const imported = await fetchHealthData(current, abort.signal);
      if (requestGeneration !== generation || abort.signal.aborted) return;
      const result = await importHealthRecords(imported.records, abort.signal, imported.retractions);
      if (requestGeneration !== generation) return;
      const syncedAt = new Date().toISOString();
      const warnings = [...imported.warnings];
      if (imported.skipped) warnings.push(`${imported.skipped} bản ghi ngoài khoảng, thiếu thông tin, sai đơn vị hoặc chưa hỗ trợ đã được bỏ qua.`);
      try { await persist(current, syncedAt); }
      catch { warnings.push("Nhật ký đã lưu, nhưng chưa lưu được thời gian đồng bộ vào bộ nhớ bảo mật."); }
      authenticationExpired = false;
      update({ lastSyncedAt: syncedAt, revision: state.revision + 1, warnings,
        message: imported.records.length || imported.retractions?.length ? `Thêm ${result.added} · cập nhật ${result.updated} bản ghi. ${result.added + result.updated === 0 ? "Nhật ký đã cập nhật, không tạo bản trùng." : "Đã lưu vào nhật ký sức khỏe."}` : "Kết nối thành công. Nguồn chưa có chỉ số phù hợp trong 30 ngày gần nhất.",
      });
    } catch (error) {
      if (requestGeneration !== generation) return;
      authenticationExpired = error instanceof HealthApiError && error.status === 401;
      update({ error: error instanceof HealthApiError ? error.message : "Chưa đồng bộ được dữ liệu. Nhật ký đã lưu vẫn được giữ nguyên." });
    } finally { clearTimeout(timeout); controller = undefined; if (!changing) update({ busy: false }); }
  })().finally(() => { inFlight = undefined; });
  return inFlight;
}
export function startHealthSyncLifecycle() {
  void initializeHealthSync().then(() => syncHealth("auto"));
  const timer = setInterval(() => { void syncHealth("auto"); }, 60000);
  const subscription = AppState.addEventListener("change", value => {
    if (value === "active") void syncHealth("auto");
    else { generation++; controller?.abort(); }
  });
  return () => { clearInterval(timer); subscription.remove(); generation++; controller?.abort(); };
}
