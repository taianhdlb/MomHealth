import { StyleSheet, View } from "react-native";
import { Card, Text } from "react-native-paper";
import { appColors, screenStyles } from "./AppScreen";

type Nutrient = { name: string; value: string };
type Props = { nutrients: Nutrient[]; subtitle?: string };

export default function NutritionCard({ nutrients, subtitle = "Tổng hợp hôm nay" }: Props) {
  return <Card mode="outlined" style={screenStyles.card}>
    <Card.Content style={styles.content}>
      <View style={{ gap: 6 }}>
        <Text variant="titleLarge" accessibilityRole="header">Dinh dưỡng</Text>
        <Text style={screenStyles.muted}>{subtitle}</Text>
      </View>
      {nutrients.map((nutrient, index) => <View key={nutrient.name} style={[styles.row, index === 0 && { borderTopWidth: 0 }]}>
        <Text variant="bodyLarge" style={{ flexGrow: 1, flexShrink: 1 }}>{nutrient.name}</Text>
        <Text variant="bodyLarge" style={{ flexShrink: 1, fontWeight: "600", color: appColors.primary }}>{nutrient.value}</Text>
      </View>)}
    </Card.Content>
  </Card>;
}

const styles = StyleSheet.create({
  content: { paddingVertical: 20, gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 12, justifyContent: "space-between", paddingVertical: 12, borderTopWidth: 1, borderTopColor: appColors.border },
});
