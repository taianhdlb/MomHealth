import { router } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { Text } from "react-native-paper";
import { AppButton as Button, screenStyles, StateCard } from "../../components/AppScreen";
import HealthMetricCard from "../../components/HealthMetricCard";
import { healthDetail, healthIcons, healthLabels, healthSource, healthRecordDate, healthValue, latestHealth, type HealthEntry } from "./health-schema";
import { getHealthRecords } from "./health-storage";
import { useFocusedLoad } from "../use-focused-load";
import { useHealthSync } from "./use-health-sync";

export default function HealthOverview() {
  const { data: records, loading, error, retry } = useFocusedLoad(getHealthRecords);
  const sync = useHealthSync();
  useEffect(() => { if (sync.revision) retry(); }, [sync.revision, retry]);
  const kinds: HealthEntry["kind"][] = ["pressure", "glucose", "heart", "weight", "oxygen", "steps", "sleep"];
  const visible = kinds.filter(kind => kind === "pressure" || kind === "glucose" || records?.some(record => !record.deletedAt && record.entry.kind === kind));
  return <View style={{ gap: 16 }}>
    <View style={{ gap: 6 }}><Text variant="titleLarge" accessibilityRole="header">Chỉ số sức khỏe</Text><Text style={screenStyles.muted}>Các lần đo gần nhất, luôn kèm nguồn và thời gian.</Text></View>
    {loading ? <StateCard loading title="Đang đọc chỉ số" /> : error ? <StateCard title="Chưa đọc được chỉ số sức khỏe" actionLabel="Thử lại" onAction={retry} /> :
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
        {visible.map(kind => {
          const record = latestHealth(records ?? [], kind);
          return <View key={kind} style={{ flexGrow: 1, flexBasis: 300 }}><HealthMetricCard title={healthLabels[kind]} icon={healthIcons[kind]}
            subtitle={record ? `${healthSource(record)} · ${record.source?.dateOnly ? healthRecordDate(record).toLocaleDateString("vi-VN") : new Date(record.createdAt).toLocaleString("vi-VN")}` : "Nhập tay hoặc kết nối nguồn để bắt đầu"}
            value={record ? healthValue(record.entry) : "Chưa có dữ liệu"} detail={record ? healthDetail(record.entry) : undefined} /></View>;
        })}
      </View>}
    {sync.connection && <Text style={screenStyles.muted} accessibilityLiveRegion="polite">{sync.busy ? "Đang cập nhật từ nguồn sức khỏe…" : sync.error ? "Nguồn sức khỏe chưa cập nhật được. Xem chi tiết ở Kết nối sức khỏe." : sync.lastSyncedAt ? `Nguồn cập nhật lúc ${new Date(sync.lastSyncedAt).toLocaleString("vi-VN")}` : "Nguồn đã cấu hình, chưa có lần đồng bộ thành công."}</Text>}
    <Button mode="outlined" icon="heart-plus" onPress={() => router.push("/health-log")}>Ghi chỉ số / Xem lịch sử</Button>
  </View>;
}
