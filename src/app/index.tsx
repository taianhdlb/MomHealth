import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Card, Text } from "react-native-paper";
import AppScreen, { AppButton as Button, appColors, ScreenIntro, screenStyles } from "../components/AppScreen";
import TodayMeals from "../features/meals/TodayMeals";
import HealthOverview from "../features/health/HealthOverview";
import { getProfile } from "../features/profile/profile-storage";
import { useFocusedLoad } from "../features/use-focused-load";

export default function HomeScreen() {
  const profile = useFocusedLoad(getProfile);
  const name = !profile.loading && !profile.error ? profile.data?.name : "";
  const date = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return <AppScreen navigation safeTop>
    <View style={styles.brand}>
      <Text variant="titleLarge" style={{ color: appColors.primary, fontWeight: "700" }}>MomHealth</Text>
      <Button mode="text" icon="information-outline" onPress={() => router.push("/data-sources")} accessibilityLabel="Thông tin ứng dụng">Thông tin</Button>
    </View>
    <ScreenIntro title={name ? `Chào ${name}` : "Chào bạn"} eyebrow={date}
      description="Cùng chăm sóc sức khỏe từ những bữa ăn mỗi ngày." />
    <Card mode="outlined" style={[screenStyles.card, { backgroundColor: appColors.soft }]}>
      <Card.Content style={screenStyles.group}>
        <Text variant="titleLarge" accessibilityRole="header">Hôm nay bạn đã ăn gì?</Text>
        <Text style={screenStyles.muted}>Tìm thực phẩm và ghi khẩu phần thực tế.</Text>
        <Button mode="contained" icon="plus" onPress={() => router.push("/add-meal")}>Ghi bữa ăn</Button>
        <View style={styles.actions}>
          <Button mode="outlined" icon="history" style={styles.action} onPress={() => router.push("/meal-history")}>Lịch sử bữa ăn</Button>
          <Button mode="outlined" icon="chart-bar" style={styles.action} onPress={() => router.push("/reports")}>Tổng hợp 7 / 30 ngày</Button>
        </View>
      </Card.Content>
    </Card>
    <TodayMeals />
    <View style={styles.sectionDivider} />
    <HealthOverview />
    <Card mode="outlined" style={screenStyles.card}>
      <Card.Content style={screenStyles.group}>
        <Text variant="titleLarge" accessibilityRole="header">Kết nối nâng cao</Text>
        <Text style={screenStyles.muted}>Nhập dữ liệu từ nhà cung cấp bằng thông tin truy cập được cấp.</Text>
        <Button mode="contained-tonal" icon="link-variant" onPress={() => router.push("/health-connect")}>Kết nối sức khỏe</Button>
      </Card.Content>
    </Card>
    <Button mode="text" icon="account-outline" onPress={() => router.push("/profile")}>Hồ sơ và mục tiêu</Button>
    <Button mode="text" icon="backup-restore" onPress={() => router.push("/backup")}>Sao lưu nhật ký</Button>
  </AppScreen>;
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  action: { flexGrow: 1, flexBasis: 220 },
  sectionDivider: { height: 1, backgroundColor: appColors.border, marginVertical: 4 },
});
