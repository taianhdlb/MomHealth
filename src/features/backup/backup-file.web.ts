import { MAX_BACKUP_BYTES } from "./backup";

export async function exportBackupFile(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".json,application/json";
    input.oncancel = () => resolve(null);
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      if (file.size > MAX_BACKUP_BYTES) { reject(new Error("Tệp vượt quá 20 MB.")); return; }
      try { resolve(await file.text()); } catch (error) { reject(error); }
    };
    input.click();
  });
}
