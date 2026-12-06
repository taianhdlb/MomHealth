import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { MAX_BACKUP_BYTES } from "./backup";

export async function exportBackupFile(text: string, filename: string) {
  if (!await Sharing.isAvailableAsync()) throw new Error("Thiết bị chưa hỗ trợ xuất tệp.");
  const directory = new Directory(Paths.cache, "momhealth-exports");
  directory.create({ idempotent: true, intermediates: true });
  const now = Date.now();
  // A receiving Android app may read the URI after the share sheet closes.
  // Keep each export independent and clean only our exports older than 7 days.
  for (const entry of directory.list()) {
    const timestamp = /^(\d{13})-[a-z0-9]+-MomHealth-\d{4}-\d{2}-\d{2}\.json$/.exec(entry.name)?.[1];
    if (entry instanceof File && timestamp && now - Number(timestamp) > 7 * 86400000) {
      try { entry.delete(); } catch { /* Cache cleanup must not prevent a new backup. */ }
    }
  }
  const file = new File(directory, `${now}-${Math.random().toString(36).slice(2)}-${filename}`);
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: "Lưu bản sao lưu MomHealth" });
}
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ["application/json", "text/plain", "application/octet-stream"], copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    if ((asset.size ?? file.size) > MAX_BACKUP_BYTES) throw new Error("Tệp vượt quá 20 MB.");
    return await file.text();
  } finally { if (file.uri.startsWith(Paths.cache.uri) && file.exists) file.delete(); }
}
