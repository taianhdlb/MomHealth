import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, usePathname } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { ActivityIndicator, Button, Card, Icon, Surface, Text, TouchableRipple, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const appColors = {
  background: "#F8F7F3",
  surface: "#FFFFFF",
  primary: "#176B5B",
  ink: "#203C34",
  muted: "#52645D",
  border: "#DCE4DD",
  soft: "#EAF3ED",
};

export const screenStyles = StyleSheet.create({
  content: { width: "100%", maxWidth: 800, alignSelf: "center", padding: 20, gap: 20 },
  group: { gap: 16 },
  card: { backgroundColor: appColors.surface, borderColor: appColors.border, borderRadius: 20 },
  control: { minHeight: 48 },
  input: { fontSize: 18, backgroundColor: appColors.surface },
  muted: { color: appColors.muted },
});

type AppButtonProps = Pick<ComponentProps<typeof Button>, "children" | "mode" | "icon" | "loading" | "disabled" | "onPress" | "style" | "contentStyle" | "accessibilityLabel" | "accessibilityHint" | "testID" | "labelStyle" | "textColor">;

// Paper's stock Button limits labels to one line; keep long Vietnamese labels scalable.
export function AppButton({ children, mode = "text", icon, loading, disabled, onPress, style, contentStyle, accessibilityLabel, accessibilityHint, testID, labelStyle, textColor }: AppButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const filled = mode === "contained" || mode === "contained-tonal";
  const backgroundColor = inactive && filled ? colors.surfaceDisabled : mode === "contained" ? colors.primary : mode === "contained-tonal" ? colors.secondaryContainer : "transparent";
  const color = inactive ? colors.onSurfaceDisabled : textColor ?? (mode === "contained" ? colors.onPrimary : mode === "contained-tonal" ? colors.onSecondaryContainer : colors.primary);
  return <Surface elevation={0} style={[{ borderRadius: 14, backgroundColor, borderWidth: mode === "outlined" ? 1 : 0, borderColor: inactive ? colors.surfaceDisabled : colors.primary }, style]}>
    <TouchableRipple onPress={onPress} disabled={inactive} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (typeof children === "string" ? children : undefined)}
      accessibilityHint={accessibilityHint} accessibilityState={{ disabled: !!inactive, busy: !!loading }} testID={testID}
      style={{ borderRadius: 14 }} rippleColor={colors.primaryContainer}>
      <View style={[{ minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, contentStyle]}>
        {loading ? <ActivityIndicator size={20} color={color} /> : icon ? <Icon source={icon} size={22} color={color} /> : null}
        <Text variant="labelLarge" style={[{ color, flexShrink: 1, textAlign: "center" }, labelStyle]}>{children}</Text>
      </View>
    </TouchableRipple>
  </Surface>;
}

export function AppSegments({ value, onValueChange, buttons }: {
  value: string; onValueChange: (value: string) => void;
  buttons: { value: string; label: string; disabled?: boolean; style?: StyleProp<ViewStyle> }[];
}) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {buttons.map(item => {
      const selected = value === item.value;
      return <Surface key={item.value} elevation={0} style={[{ flexGrow: 1, flexBasis: 120, borderWidth: 1, borderRadius: 14,
        borderColor: selected ? appColors.primary : appColors.border, backgroundColor: selected ? appColors.primary : appColors.surface }, item.style]}>
        <TouchableRipple onPress={() => onValueChange(item.value)} disabled={item.disabled} accessibilityRole="button" accessibilityLabel={item.label}
          accessibilityState={{ selected, disabled: !!item.disabled }} style={{ flex: 1, borderRadius: 14 }}>
          <View style={{ flex: 1, minHeight: 52, padding: 12, alignItems: "center", justifyContent: "center" }}>
            <Text variant="labelLarge" style={{ textAlign: "center", color: selected ? "#FFFFFF" : appColors.ink, opacity: item.disabled ? 0.6 : 1 }}>{item.label}</Text>
          </View>
        </TouchableRipple>
      </Surface>;
    })}
  </View>;
}

const destinations = [
  { href: "/", label: "Hôm nay", icon: "view-dashboard-outline" },
  { href: "/meal-history", label: "Lịch sử", icon: "history" },
  { href: "/reports", label: "Báo cáo", icon: "chart-box-outline" },
  { href: "/profile", label: "Hồ sơ", icon: "account-outline" },
] as const;

export function ScreenFrame({ children, navigation = false, safeTop = false }: {
  children: ReactNode; navigation?: boolean; safeTop?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  return <View style={{ flex: 1, backgroundColor: appColors.background, paddingTop: safeTop ? insets.top : 0 }}>
    {children}
    {navigation && <View style={{ backgroundColor: appColors.surface, borderTopWidth: 1, borderTopColor: appColors.border, paddingBottom: insets.bottom }}>
      <View accessibilityLabel="Điều hướng chính" style={styles.navigation}>
        {destinations.map(item => {
          const selected = pathname === item.href;
          return <Pressable key={item.href} accessibilityRole="button" accessibilityLabel={item.label}
            accessibilityState={{ selected }} onPress={() => { if (!selected) router.navigate(item.href); }}
            style={({ pressed }) => [styles.destination, { backgroundColor: selected || pressed ? appColors.soft : "transparent" }]}>
            <MaterialCommunityIcons name={item.icon} size={24} color={selected ? appColors.primary : appColors.muted} accessible={false} />
            <Text variant="labelMedium" style={{ color: selected ? appColors.primary : appColors.muted, textAlign: "center" }}>{item.label}</Text>
          </Pressable>;
        })}
      </View>
    </View>}
  </View>;
}

export default function AppScreen({ children, keyboard = false, navigation = false, safeTop = false }: {
  children: ReactNode; keyboard?: boolean; navigation?: boolean; safeTop?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return <ScreenFrame navigation={navigation} safeTop={safeTop}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={keyboard && Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={keyboard}
        contentContainerStyle={[screenStyles.content, { paddingBottom: navigation ? 28 : insets.bottom + 28 }]}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </ScreenFrame>;
}

export function ScreenIntro({ title, description, eyebrow }: { title: string; description?: string; eyebrow?: string }) {
  return <View style={{ gap: 8 }}>
    {eyebrow && <Text variant="labelLarge" style={{ color: appColors.primary }}>{eyebrow}</Text>}
    <Text variant="headlineSmall" accessibilityRole="header" style={{ color: appColors.ink, fontWeight: "700" }}>{title}</Text>
    {description && <Text variant="bodyMedium" style={screenStyles.muted}>{description}</Text>}
  </View>;
}

export function SectionCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <Card mode="outlined" style={screenStyles.card}>
    <Card.Content style={{ gap: 16, paddingVertical: 20 }}>
      <View style={{ gap: 6 }}>
        <Text variant="titleLarge" accessibilityRole="header" style={{ color: appColors.ink }}>{title}</Text>
        {description && <Text style={screenStyles.muted}>{description}</Text>}
      </View>
      {children}
    </Card.Content>
  </Card>;
}

export function StateCard({ title, description, icon = "notebook-outline", loading = false, actionLabel, onAction }: {
  title: string; description?: string; icon?: ComponentProps<typeof MaterialCommunityIcons>["name"];
  loading?: boolean; actionLabel?: string; onAction?: () => void;
}) {
  return <Card mode="outlined" style={screenStyles.card}>
    <Card.Content style={{ gap: 12, paddingVertical: 24 }}>
      {loading ? <ActivityIndicator accessibilityLabel={title} style={{ alignSelf: "flex-start" }} /> :
        <MaterialCommunityIcons name={icon} size={30} color={appColors.primary} accessible={false} />}
      <Text variant="titleMedium" accessibilityLiveRegion="polite" style={{ color: appColors.ink }}>{title}</Text>
      {description && <Text style={screenStyles.muted}>{description}</Text>}
      {actionLabel && onAction && <AppButton mode="outlined" onPress={onAction} style={{ alignSelf: "flex-start" }}>{actionLabel}</AppButton>}
    </Card.Content>
  </Card>;
}

const styles = StyleSheet.create({
  navigation: { width: "100%", maxWidth: 800, alignSelf: "center", flexDirection: "row", padding: 8, gap: 4 },
  destination: { flex: 1, minHeight: 64, borderRadius: 14, alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, paddingHorizontal: 2 },
});
