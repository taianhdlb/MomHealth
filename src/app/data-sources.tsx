import { useRef, useState } from "react";
import Constants from "expo-constants";
import { router } from "expo-router";
import { Linking } from "react-native";
import { List, Text } from "react-native-paper";
import AppScreen, { AppButton as Button, ScreenIntro, SectionCard, screenStyles } from "../components/AppScreen";
import { getCatalogue, refreshCatalogue } from "../features/meals/catalogue-storage";
import { foodSources, recipeSourceUrl } from "../features/meals/food-sources";
import { useFocusedLoad } from "../features/use-focused-load";

export default function DataSourcesScreen() {
  const { data, error, retry } = useFocusedLoad(getCatalogue);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  async function refresh() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage("");
    try { await refreshCatalogue(); setMessage("Đã tải dữ liệu để sử dụng ngoại tuyến."); retry(); }
    catch { setMessage("Không thể tải dữ liệu. Bản hiện tại vẫn khả dụng."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <AppScreen>
    <ScreenIntro eyebrow={`MOMHEALTH · ${Constants.expoConfig?.version ?? "1.0.0"}`} title="Minh bạch từ nguồn dữ liệu" description="Biết số liệu đến từ đâu và cách thông tin của bạn được lưu trữ." />
    <SectionCard title="Dữ liệu món Việt" description="Danh mục có sẵn để tra cứu ngay cả khi không có mạng.">
      <Text>{data ? `${data.foods.length} thực phẩm · ${data.recipes.length} công thức tham khảo` : error ? "Chưa đọc được danh mục." : "Đang tải danh mục…"}</Text>
      {error && <Button onPress={retry}>Thử lại</Button>}
      <Text style={screenStyles.muted}>{data?.fetchedAt ? `Tải gần nhất: ${new Date(data.fetchedAt).toLocaleString("vi-VN")}` : "Dữ liệu ngoại tuyến có sẵn"}</Text>
      {!!data?.warning && <Text>{data.warning}</Text>}
      <List.Accordion title="Nguồn và phiên bản dữ liệu" titleNumberOfLines={0} style={{ backgroundColor: "transparent" }}>
        <Text>Dữ liệu cố định theo phiên bản đã kiểm tra. Công thức NutriCare cần định lượng nguyên liệu để tính dinh dưỡng.</Text>
        <Button icon="open-in-new" onPress={() => { void Linking.openURL(foodSources["vietnam-food-analysis"].url); }}>Bảng dinh dưỡng Việt</Button>
        <Button icon="open-in-new" onPress={() => { void Linking.openURL(recipeSourceUrl); }}>Công thức NutriCare</Button>
      </List.Accordion>
      <Button mode="outlined" icon="cloud-download-outline" loading={busy} disabled={busy} onPress={() => { void refresh(); }}>Tải lại dữ liệu</Button>
      {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
    </SectionCard>
    <SectionCard title="Thực phẩm đóng gói" description="Tra cứu trực tuyến từ Open Food Facts.">
      <Text>Đối chiếu số liệu và đơn vị khẩu phần với nhãn sản phẩm bạn sử dụng.</Text>
      <Button icon="open-in-new" onPress={() => { void Linking.openURL(foodSources["open-food-facts"].url); }}>Open Food Facts</Button>
    </SectionCard>
    <SectionCard title="Nguồn chỉ số sức khỏe" description="Chỉ đồng bộ khi bạn cho phép và có thông tin truy cập hợp lệ.">
      <Text>Google Health API: bước chân, nhịp tim khi nghỉ, cân nặng, giấc ngủ. FHIR R4: huyết áp, đường huyết, nhịp tim, cân nặng, SpO₂.</Text>
      <Button mode="contained-tonal" icon="heart-pulse" onPress={() => router.push("/health-connect")}>Quản lý kết nối sức khỏe</Button>
    </SectionCard>
    <SectionCard title="Quyền riêng tư và cách sử dụng">
      <Button mode="outlined" icon="backup-restore" onPress={() => router.push("/backup")}>Sao lưu và khôi phục</Button>
      <Text>Nhật ký và hồ sơ lưu cục bộ bằng AsyncStorage, chưa mã hóa. Gỡ ứng dụng hoặc xóa dữ liệu có thể làm mất nhật ký.</Text>
      <Text>Token kết nối được lưu bằng SecureStore trên điện thoại. Trên web, token chỉ tồn tại trong phiên hiện tại. Ngắt kết nối sẽ xóa token, không xóa nhật ký.</Text>
      <Text>Từ khóa tìm thực phẩm gửi đến Open Food Facts; danh mục tải từ GitHub. Chỉ số sức khỏe được đọc từ nguồn đã kết nối, không gửi nhật ký hoặc hồ sơ lên những nguồn này.</Text>
      <Text style={screenStyles.muted}>Dinh dưỡng được ước tính theo nguồn và khẩu phần. Thông tin sức khỏe mang tính tham khảo, không thay thế chẩn đoán hoặc điều trị.</Text>
    </SectionCard>
  </AppScreen>;
}
