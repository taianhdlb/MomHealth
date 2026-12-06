import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps } from "react";
import { View } from "react-native";
import { Card, Text } from "react-native-paper";
import { appColors, screenStyles } from "./AppScreen";

type Props = {
  title: string;
  subtitle: string;
  value: string;
  detail?: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
};

export default function HealthMetricCard({ title, subtitle, value, detail, icon }: Props) {
  return <Card mode="outlined" style={screenStyles.card}>
    <Card.Content style={{ gap: 14, paddingVertical: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ padding: 12, borderRadius: 16, backgroundColor: appColors.soft }}>
          <MaterialCommunityIcons name={icon} size={26} color={appColors.primary} accessible={false} />
        </View>
        <Text variant="titleLarge" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
      </View>
      <Text variant="headlineSmall" style={{ color: appColors.ink, fontWeight: "700" }}>{value}</Text>
      {detail && <Text variant="bodyMedium">{detail}</Text>}
      <Text variant="bodySmall" style={screenStyles.muted}>{subtitle}</Text>
    </Card.Content>
  </Card>;
}
