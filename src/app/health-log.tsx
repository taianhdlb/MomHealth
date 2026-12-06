import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { Card, Text } from "react-native-paper";
import AppScreen, { AppButton as Button, AppSegments as SegmentedButtons, appColors, ScreenIntro, SectionCard, screenStyles, StateCard } from "../components/AppScreen";
import HealthEntryForm from "../features/health/HealthEntryForm";
import { healthDetail, healthLabels, healthSource, healthRecordDate, healthValue, type HealthRecord } from "../features/health/health-schema";
import { getHealthRecords, setHealthDeleted } from "../features/health/health-storage";
import { useHealthSync } from "../features/health/use-health-sync";

export default function HealthLogScreen() {
  const [kind, setKind] = useState<"pressure" | "glucose">("pressure");
  const [filter, setFilter] = useState("all");
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [deleted, setDeleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const lock = useRef(false);
  const [limit, setLimit] = useState(20);
  const sync = useHealthSync();
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true); setError("");
    getHealthRecords().then(data => { if (active) setRecords(data); }).catch(() => { if (active) setError("Chưa đọc được lịch sử chỉ số."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision, sync.revision]));
  async function change(record: HealthRecord) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await setHealthDeleted(record.id, !record.deletedAt); setRevision(value => value + 1); setMessage(record.deletedAt ? "Đã khôi phục chỉ số." : "Đã chuyển chỉ số vào mục Đã xóa."); }
    catch { setError("Thao tác chưa thành công. Hãy thử lại."); }
    finally { lock.current = false; setBusy(false); }
  }
  const visible = records.filter(record => !!record.deletedAt === deleted && (filter === "all" || record.entry.kind === filter)).sort((a, b) => healthRecordDate(b).getTime() - healthRecordDate(a).getTime());
  const available = Object.entries(healthLabels).filter(([key]) => records.some(record => record.entry.kind === key));
  return <AppScreen keyboard>
    <ScreenIntro eyebrow="NHẬT KÝ SỨC KHỎE" title="Theo dõi từng lần đo" description="Ghi kết quả đo thực tế hoặc lấy tự động từ nguồn bạn đã kết nối." />
    <Button mode="contained-tonal" icon="link-variant" onPress={() => router.navigate("/health-connect")}>Kết nối dữ liệu sức khỏe</Button>
    <SectionCard title="Ghi chỉ số mới" description="Giữ đúng đơn vị đo và hoàn cảnh đo để dễ đối chiếu.">
      <SegmentedButtons value={kind} onValueChange={value => { setKind(value as typeof kind); setMessage(""); }} buttons={[{ value: "pressure", label: "Huyết áp", disabled: formBusy }, { value: "glucose", label: "Đường huyết", disabled: formBusy }]} />
      <HealthEntryForm key={kind} kind={kind} onSavingChange={setFormBusy} onSaved={() => { setMessage("Đã lưu chỉ số."); setRevision(value => value + 1); }} />
    </SectionCard>
    {!!message && <Text accessibilityLiveRegion="polite" style={{ color: appColors.primary }}>{message}</Text>}
    <ScreenIntro title="Lịch sử chỉ số" description="Bao gồm nhập thủ công và các bản ghi đồng bộ; xóa có thể khôi phục." />
    <SegmentedButtons value={deleted ? "deleted" : "active"} onValueChange={value => { setDeleted(value === "deleted"); setLimit(20); }} buttons={[{ value: "active", label: "Đã ghi" }, { value: "deleted", label: "Đã xóa" }]} />
    {available.length > 1 && <SegmentedButtons value={filter} onValueChange={value => { setFilter(value); setLimit(20); }} buttons={[{ value: "all", label: "Tất cả chỉ số" }, ...available.map(([value, label]) => ({ value, label }))]} />}
    {loading ? <StateCard loading title="Đang đọc lịch sử chỉ số" /> : error ? <StateCard title={error} actionLabel="Thử lại" onAction={() => setRevision(value => value + 1)} /> : <>
      {visible.length === 0 && <StateCard icon="heart-pulse" title={deleted ? "Chưa có chỉ số đã xóa" : "Chưa có chỉ số trong mục này"} description={deleted ? "Các chỉ số bạn xóa sẽ xuất hiện ở đây để khôi phục." : "Ghi kết quả đo ở trên hoặc kết nối nguồn để bắt đầu."} />}
      {visible.slice(0, limit).map(record => <Card key={record.id} mode="outlined" style={screenStyles.card}>
        <Card.Content style={{ gap: 10, paddingVertical: 20 }}>
          <Text variant="titleMedium">{healthLabels[record.entry.kind]}</Text>
          <Text variant="headlineSmall" style={{ color: appColors.ink, fontWeight: "700" }}>{healthValue(record.entry)}</Text>
          <Text>{healthDetail(record.entry)}</Text>
          <Text style={screenStyles.muted}>{healthSource(record)} · {record.source?.dateOnly ? healthRecordDate(record).toLocaleDateString("vi-VN") : new Date(record.createdAt).toLocaleString("vi-VN")}</Text>
          {record.periodStart && !record.source?.dateOnly && <Text variant="bodySmall" style={screenStyles.muted}>Bắt đầu: {new Date(record.periodStart).toLocaleString("vi-VN")}</Text>}
          {!!record.entry.notes && <Text>{record.entry.notes}</Text>}
          {record.retractedAt ? <Text style={screenStyles.muted}>Đã bị nguồn thu hồi</Text> : <View style={{ alignItems: "flex-end" }}><Button disabled={busy || formBusy} accessibilityLabel={`${record.deletedAt ? "Khôi phục" : "Xóa"} ${healthLabels[record.entry.kind]} ${healthValue(record.entry)}`} onPress={() => { void change(record); }}>{record.deletedAt ? "Khôi phục" : "Xóa"}</Button></View>}
        </Card.Content>
      </Card>)}
      {visible.length > limit && <Button mode="outlined" onPress={() => setLimit(value => value + 20)}>Xem thêm chỉ số</Button>}
    </>}
    <Text variant="bodySmall" style={screenStyles.muted}>Nhật ký để theo dõi và trao đổi với chuyên gia, không dùng để tự chẩn đoán.</Text>
  </AppScreen>;
}
