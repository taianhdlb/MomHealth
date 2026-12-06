import { View } from "react-native";
import { List, Text } from "react-native-paper";
import { nutritionCoverage, type Nutrition } from "./nutrition";

export default function NutritionCoverage({ items }: { items: { name: string; nutrition?: Nutrition }[] }) {
  if (!items.length) return null;
  const coverage = nutritionCoverage(items);
  const missing = coverage.filter((row) => row.missing.length > 0);
  if (!missing.length) return null;
  return <View>

    {missing.length > 0 && <List.Accordion title="Chi tiết dữ liệu thiếu" titleNumberOfLines={2}>
      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        {missing.map((row) => <View key={row.key}>
          <Text variant="titleSmall">{row.name}</Text>
          <Text>{row.missing.join(", ")}</Text>
        </View>)}

      </View>
    </List.Accordion>}

  </View>;
}
