import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { MD3LightTheme, PaperProvider } from "react-native-paper";
import { appColors } from "../components/AppScreen";
import { HealthSyncLifecycle } from "../features/health/use-health-sync";

const theme = {
  ...MD3LightTheme,

  roundness: 4,
  fonts: { ...MD3LightTheme.fonts, ...Object.fromEntries(Object.entries(MD3LightTheme.fonts).map(([key, font]) => [key, {
    ...font,
    fontSize: ("fontSize" in font ? font.fontSize : 14) + 2,
    lineHeight: ("lineHeight" in font ? font.lineHeight : 20) + 2,
  }])) },

  colors: {
    ...MD3LightTheme.colors,

    primary: appColors.primary,
    onPrimary: "#FFFFFF",
    primaryContainer: "#DDEFE5",
    onPrimaryContainer: appColors.ink,
    secondary: appColors.muted,
    secondaryContainer: appColors.soft,
    onSecondaryContainer: appColors.ink,
    background: appColors.background,
    onBackground: appColors.ink,
    surface: appColors.surface,
    onSurface: appColors.ink,
    surfaceVariant: "#EFF1E9",
    onSurfaceVariant: appColors.muted,
    outline: "#73857B",
    outlineVariant: appColors.border,
    elevation: { ...MD3LightTheme.colors.elevation, level1: "#FFFFFF", level2: "#F1F5EE", level3: "#EAF3ED" },
    error: "#BA1A1A",
  },
};

export default function RootLayout() {
  return (
    <PaperProvider theme={theme}>
      <StatusBar style="dark" />
      <HealthSyncLifecycle />

      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTintColor: theme.colors.primary,
          contentStyle: { backgroundColor: theme.colors.background },
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTitleStyle: {
            fontWeight: "700",
            fontSize: 20,
          },
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: "MomHealth",
            headerShown: false,
          }}
        />
        <Stack.Screen name="add-meal" options={{ title: "Ghi bữa ăn" }} />
        <Stack.Screen name="compose-meal" options={{ title: "Món nhiều nguyên liệu" }} />
        <Stack.Screen name="meal-history" options={{ title: "Lịch sử bữa ăn" }} />
        <Stack.Screen name="health-log" options={{ title: "Ghi chỉ số sức khỏe" }} />
        <Stack.Screen name="profile" options={{ title: "Hồ sơ và mục tiêu" }} />
        <Stack.Screen name="backup" options={{ title: "Sao lưu nhật ký" }} />
        <Stack.Screen name="reports" options={{ title: "Tổng hợp nhiều ngày" }} />
        <Stack.Screen name="health-connect" options={{ title: "Kết nối sức khỏe" }} />
        <Stack.Screen name="data-sources" options={{ title: "Thông tin ứng dụng" }} />
      </Stack>
    </PaperProvider>
  );
}
