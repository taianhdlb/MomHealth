import { useState } from "react";
import { View } from "react-native";
import { Card, List, ProgressBar, Text } from "react-native-paper";
import AppScreen, { AppSegments as SegmentedButtons, appColors, ScreenIntro, SectionCard, screenStyles, StateCard } from "../components/AppScreen";
import NutritionCard from "../components/NutritionCard";
import NutritionCoverage from "../features/meals/NutritionCoverage";
import { nutritionRows } from "../features/meals/nutrition";
import { healthDetail, healthLabels, healthSource, healthValue } from "../features/health/health-schema";
import { recordedAverage, summarizeDays } from "../features/insights/daily-summary";
import { useDashboard } from "../features/insights/use-dashboard";
import Suggestions from "../features/insights/Suggestions";

export default function ReportsScreen() {
  const { data, loading, error, retry } = useDashboard();
  const [range, setRange] = useState("7");
  const [selected, setSelected] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const days = data ? summarizeDays(data.meals, data.health, Number(range)) : [];
  const day = days.find(item => item.key === selected) ?? days[0];
  const maximum = Math.max(1, ...days.map(item => item.calories ?? 0));
  const average = recordedAverage(days);
  const recordedDays = days.filter(item => item.calories !== null).length;
  return <AppScreen navigation>
    <ScreenIntro eyebrow="BÁO CÁO" title="Tổng hợp nhiều ngày" description="Nhìn lại bữa ăn và chỉ số sức khỏe đã ghi trong 7 hoặc 30 ngày gần nhất." />
    <SegmentedButtons value={range} onValueChange={value => { setRange(value); setSelected(undefined); }} buttons={[
      { value: "7", label: "7 ngày", style: screenStyles.control },
      { value: "30", label: "30 ngày", style: screenStyles.control },
    ]} />
    {loading ? <StateCard loading title="Đang tổng hợp dữ liệu" /> : error ? <StateCard title="Chưa tải được dữ liệu tổng hợp"
      description="Hãy tải lại để xem các bữa ăn và chỉ số đã ghi." icon="cloud-alert-outline" actionLabel="Thử lại" onAction={retry} /> : data && day && <>
      <SectionCard title={`Nhật ký ${range} ngày`}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20 }}>
          <View style={{ flexGrow: 1, flexBasis: 200, gap: 6 }}>
            <Text variant="headlineSmall" style={{ color: appColors.primary, fontWeight: "700" }}>{recordedDays}/{range} ngày có ghi bữa ăn</Text>
          </View>
          <View style={{ flexGrow: 1, flexBasis: 200, gap: 6 }}>
            <Text variant="headlineSmall" style={{ color: appColors.primary, fontWeight: "700" }}>{average === null ? "Chưa có dữ liệu" : `${average.toLocaleString("vi-VN")} kcal`}</Text>
            <Text style={screenStyles.muted}>Trung bình trên ngày có ghi</Text>
          </View>
        </View>
        <Text variant="bodySmall" style={screenStyles.muted}>Ngày chưa ghi không được tính là 0 kcal.</Text>
      </SectionCard>
      <View style={{ borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface }}>
        <List.Accordion title="Năng lượng theo ngày" titleNumberOfLines={0} description="Chọn một ngày để xem chi tiết" descriptionNumberOfLines={0}
          style={{ backgroundColor: appColors.surface, minHeight: 64 }} expanded={expanded} onPress={() => setExpanded(value => !value)}>
          <View style={{ gap: 12, padding: 12 }}>
            <Text variant="bodySmall" style={screenStyles.muted}>Độ dài thanh so sánh các ngày có ghi, không phải mục tiêu calories.</Text>
            {days.map(item => <Card key={item.key} mode="outlined" style={[screenStyles.card, item.key === day.key && { borderColor: appColors.primary, backgroundColor: appColors.soft }]}
              onPress={() => { setSelected(item.key); setExpanded(false); }} accessibilityRole="button" accessibilityState={{ selected: item.key === day.key }}
              accessibilityLabel={`Xem ngày ${item.date.toLocaleDateString("vi-VN")}, ${item.calories === null ? "chưa ghi bữa ăn" : `${item.calories.toLocaleString("vi-VN")} kcal`}`}>
              <Card.Content style={{ gap: 8, paddingVertical: 16 }}>
                <Text variant="titleMedium">{item.key === day.key ? "Đang xem · " : ""}{item.date.toLocaleDateString("vi-VN")}</Text>
                <Text>{item.calories === null ? "Chưa ghi bữa ăn" : `${item.calories.toLocaleString("vi-VN")} kcal · ${item.meals.length} món`} · {item.measurements.length} lần ghi chỉ số</Text>
                {item.calories !== null && <ProgressBar progress={item.calories / maximum} style={{ height: 8, borderRadius: 4 }}
                  accessibilityLabel={`${item.calories.toLocaleString("vi-VN")} kcal đã ghi`} />}
              </Card.Content>
            </Card>)}
          </View>
        </List.Accordion>
      </View>
      <ScreenIntro title={`Chi tiết ${day.date.toLocaleDateString("vi-VN")}`} description="Dinh dưỡng và chỉ số sức khỏe của ngày đang xem." />
      {day.meals.length ? <><NutritionCard nutrients={nutritionRows(day.meals)} subtitle="Dinh dưỡng trong ngày" /><NutritionCoverage items={day.meals} /></> :
        <StateCard title="Chưa có dữ liệu dinh dưỡng ngày này" description="Ngày này chưa có bữa ăn được ghi." icon="food-outline" />}
      <Suggestions meals={day.meals} profile={data.profile} />
      <Text variant="titleLarge" accessibilityRole="header">Chỉ số cùng ngày</Text>
      {!day.measurements.length && <StateCard title="Chưa ghi chỉ số sức khỏe ngày này" description="Chỉ số đã ghi sẽ được hiển thị cùng ngày với bữa ăn." icon="heart-pulse" />}
      {day.measurements.map(record => <Card key={record.id} mode="outlined" style={screenStyles.card}><Card.Content style={{ gap: 10, paddingVertical: 20 }}>
        <Text variant="titleMedium">{healthLabels[record.entry.kind]}</Text>
        <Text variant="bodySmall" style={screenStyles.muted}>{healthSource(record)} · {record.source?.dateOnly ? "Tổng hợp theo ngày" : new Date(record.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</Text>
        <Text variant="titleLarge">{healthValue(record.entry)}</Text>
        <Text>{healthDetail(record.entry)}</Text>
      </Card.Content></Card>)}
      <Text variant="bodySmall" style={screenStyles.muted}>Nhận xét dựa trên mục tiêu hiện tại.</Text>
    </>}
  </AppScreen>;
}
