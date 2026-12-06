import { StyleSheet } from "react-native";
import { ProgressBar, Surface, Text } from "react-native-paper";
import { appColors } from "./AppScreen";

type Props = { current: number; target?: number | null; hasMeals?: boolean };

export default function CalorieCard({ current, target, hasMeals = true }: Props) {
  const progress = target ? Math.min(current / target, 1) : 0;
  return <Surface style={styles.container} elevation={0}>
    <Text variant="titleMedium" accessibilityRole="header" style={{ color: appColors.primary }}>Calories hôm nay</Text>
    <Text variant={hasMeals ? "displaySmall" : "headlineSmall"} style={{ color: appColors.ink, fontWeight: "700" }}>{hasMeals ? `${current.toLocaleString("vi-VN")} kcal` : "Chưa có dữ liệu"}</Text>
    <Text variant="bodyMedium" style={{ color: appColors.muted }}>{target ? `Mục tiêu bạn đặt: ${target.toLocaleString("vi-VN")} kcal` : "Chưa đặt mục tiêu calories"}</Text>
    {!!target && hasMeals && <ProgressBar progress={progress} style={styles.progress} accessibilityLabel={`Calories đã ghi ${current.toLocaleString("vi-VN")} kcal, mục tiêu ${target.toLocaleString("vi-VN")} kcal`} />}
    <Text variant="bodySmall" style={{ color: appColors.muted }}>Tổng từ các bữa ăn đã ghi.</Text>
  </Surface>;
}

const styles = StyleSheet.create({
  container: { padding: 24, borderRadius: 24, backgroundColor: appColors.soft, borderWidth: 1, borderColor: "#CEE1D5", gap: 12 },
  progress: { height: 10, borderRadius: 8, backgroundColor: "#CEE1D5" },
});
