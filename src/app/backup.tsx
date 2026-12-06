import { useRef, useState } from "react";
import { Text } from "react-native-paper";
import AppScreen, { AppButton as Button, ScreenIntro, SectionCard, screenStyles } from "../components/AppScreen";
import { createBackup, parseBackup, restoreBackup, serializeBackup, type Backup } from "../features/backup/backup";
import { exportBackupFile, pickBackupFile } from "../features/backup/backup-file";

export default function BackupScreen() {
  const [preview, setPreview] = useState<Backup>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  async function run(action: () => Promise<void>, error: string) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage("");
    try { await action(); } catch { setMessage(error); }
    finally { lock.current = false; setBusy(false); }
  }
  return <AppScreen>
    <ScreenIntro title="Sao lưu nhật ký" description="Giữ một bản dữ liệu để chuyển thiết bị hoặc khôi phục khi cần." />
    <SectionCard title="Xuất dữ liệu">
      <Text>Bao gồm bữa ăn, chỉ số, hồ sơ và các bản ghi đã xóa. Không chứa token kết nối.</Text>
      <Text style={screenStyles.muted}>Tệp chứa thông tin sức khỏe và chưa được mã hóa. Chỉ lưu hoặc chia sẻ với nơi bạn tin cậy.</Text>
      <Button mode="contained" icon="download-outline" disabled={busy} onPress={() => void run(async () => {
        const backup = await createBackup();
        await exportBackupFile(serializeBackup(backup), `MomHealth-${backup.exportedAt.slice(0, 10)}.json`);
        setMessage("Đã tạo tệp. Kiểm tra nơi lưu đã chọn.");
      }, "Không thể xuất dữ liệu. Nhật ký hiện tại vẫn được giữ.")}>Xuất bản sao lưu</Button>
    </SectionCard>
    <SectionCard title="Nhập bản sao lưu">
      <Text>Chỉ thêm bản ghi chưa có. Các chỉnh sửa và bản ghi đã xóa trên thiết bị này được giữ nguyên. Hồ sơ chỉ được nhập nếu thiết bị chưa lưu hồ sơ.</Text>
      <Button mode="outlined" icon="upload-outline" disabled={busy} onPress={() => void run(async () => {
        setPreview(undefined);
        const text = await pickBackupFile();
        if (text !== null) setPreview(parseBackup(text));
      }, "Tệp không hợp lệ, không đọc được hoặc vượt quá 20 MB. Chưa nhập dữ liệu.")}>Chọn tệp sao lưu</Button>
      {preview && <>
        <Text variant="titleMedium">Bản sao lưu {new Date(preview.exportedAt).toLocaleDateString("vi-VN")}</Text>
        <Text>{preview.meals.length} bữa ăn · {preview.health.length} chỉ số</Text>
        <Button mode="contained" icon="check" disabled={busy} loading={busy} onPress={() => void run(async () => {
          const result = await restoreBackup(preview);
          setPreview(undefined);
          setMessage(`Đã thêm ${result.meals} bữa ăn và ${result.health} chỉ số.${result.profile ? " Đã nhập hồ sơ." : " Giữ hồ sơ hiện tại."}`);
        }, "Chưa nhập xong. Một phần có thể đã lưu; chọn Xác nhận nhập để tiếp tục, không tạo bản trùng.")}>Xác nhận nhập</Button>
        <Button disabled={busy} onPress={() => setPreview(undefined)}>Hủy</Button>
      </>}
    </SectionCard>
    {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
  </AppScreen>;
}
