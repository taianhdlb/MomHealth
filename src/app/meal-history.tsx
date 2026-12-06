import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { SectionList, View } from "react-native";
import { Card, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppScreen, { AppButton as Button, AppSegments as SegmentedButtons, appColors, ScreenFrame, ScreenIntro, screenStyles, StateCard } from "../components/AppScreen";
import MealEditor from "../features/meals/MealEditor";
import { deleteMeal, getMeals, repeatMeal, restoreMeal, totalCalories, type StoredMeal } from "../features/meals/meal-storage";

export default function MealHistoryScreen() {
  const [meals, setMeals] = useState<StoredMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [mode, setMode] = useState("history");
  const [editing, setEditing] = useState<StoredMeal | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const insets = useSafeAreaInsets();
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true); setError("");
    getMeals({ includeDeleted: true }).then((data) => { if (active) setMeals(data); })
      .catch(() => { if (active) setError("Chưa đọc được lịch sử. Hãy thử lại."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]));
  const reload = () => setRevision((value) => value + 1);
  async function repeat(meal: StoredMeal) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage("");
    try { await repeatMeal(meal.id); setMessage(`Đã ghi ${meal.name} cho hôm nay.`); reload(); }
    catch { setError("Không thể ghi lại bữa ăn. Hãy thử lại."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function change(meal: StoredMeal) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      await (meal.deletedAt ? restoreMeal(meal.id) : deleteMeal(meal.id));
      reload();
    } catch { setError("Chưa thực hiện được. Món vẫn giữ trạng thái cũ; hãy thử lại."); }
    finally { lock.current = false; setBusy(false); }
  }
  if (editing) return <AppScreen keyboard>
    <ScreenIntro title="Chỉnh sửa bữa ăn" description="Cập nhật thông tin và lưu thay đổi cho bữa ăn đã chọn." />
    <MealEditor meal={editing} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />
  </AppScreen>;
  const groups = new Map<string, StoredMeal[]>();
  meals.filter((meal) => mode === "deleted" ? !!meal.deletedAt : !meal.deletedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).forEach((meal) => {
      const day = new Date(meal.createdAt).toLocaleDateString("vi-VN");
      groups.set(day, [...(groups.get(day) ?? []), meal]);
    });
  const sections = [...groups].map(([title, data]) => ({ title, data }));
  return <ScreenFrame navigation>
    <SectionList style={{ flex: 1 }} contentContainerStyle={[screenStyles.content, { paddingBottom: Math.max(insets.bottom, 28), gap: 12 }]}
      sections={loading || error ? [] : sections} keyExtractor={(meal) => meal.id} stickySectionHeadersEnabled={false}
      ListHeaderComponent={<View style={{ gap: 20, marginBottom: 8 }}>
        <ScreenIntro eyebrow="NHẬT KÝ" title="Lịch sử bữa ăn" description="Xem lại theo ngày, chỉnh sửa hoặc khôi phục bữa ăn đã xóa." />
        <SegmentedButtons value={mode} onValueChange={setMode} buttons={[
          { value: "history", label: "Lịch sử", disabled: busy, style: screenStyles.control },
          { value: "deleted", label: "Đã xóa", disabled: busy, style: screenStyles.control },
        ]} />
        <Text variant="bodySmall" style={screenStyles.muted}>{mode === "deleted" ? "Bữa ăn đã xóa không tính vào tổng dinh dưỡng. Bạn có thể khôi phục bất cứ lúc nào." : "Món đã xóa được giữ trong mục Đã xóa để khôi phục."}</Text>
        {loading && <StateCard loading title="Đang đọc lịch sử" />}
        {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
        {!!error && <StateCard title="Chưa tải được lịch sử" description={error} icon="cloud-alert-outline" actionLabel="Thử lại" onAction={reload} />}
      </View>}
      ListEmptyComponent={!loading && !error ? <StateCard title={mode === "deleted" ? "Chưa có món đã xóa" : "Chưa có bữa ăn được ghi"}
        description={mode === "deleted" ? "Các bữa ăn bạn xóa sẽ xuất hiện ở đây." : "Bắt đầu ghi bữa ăn để xem lại khẩu phần và dinh dưỡng theo ngày."}
        icon={mode === "deleted" ? "delete-outline" : "food-outline"} actionLabel={mode === "history" ? "Ghi bữa ăn" : undefined}
        onAction={mode === "history" ? () => router.push("/add-meal") : undefined} /> : undefined}
      renderSectionHeader={({ section }) => <View style={{ gap: 6, paddingTop: 12, paddingBottom: 4 }}>
        <Text variant="titleLarge" accessibilityRole="header">{section.title}</Text>
        <Text style={{ color: appColors.primary }}>{totalCalories(section.data).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal{mode === "deleted" ? " đã xóa" : " đã ghi"} · {section.data.length} món</Text>
      </View>}
      renderItem={({ item }) => <Card mode="outlined" style={screenStyles.card}>
        <Card.Content style={{ gap: 10, paddingVertical: 20 }}>
          <Text variant="titleLarge">{item.name}</Text>
          <Text style={{ color: appColors.primary }}>{new Date(item.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} · {item.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal</Text>
          <Text style={screenStyles.muted}>{item.recipe ? `${item.recipe.eaten}/${item.recipe.servings} phần · ${item.recipe.ingredients.length} nguyên liệu` : item.source ? `${item.source.quantity} ${item.source.unit}` : "Nhập thủ công"}</Text>
          {!!item.notes && <Text>{item.notes}</Text>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 }}>
            {!item.deletedAt && <Button mode="contained-tonal" icon="repeat" accessibilityLabel={`Ghi lại ${item.name}`} disabled={busy} onPress={() => void repeat(item)}>Ăn lại hôm nay</Button>}
            {!item.deletedAt && <Button mode="outlined" icon="pencil-outline" accessibilityLabel={`Sửa ${item.name}`} disabled={busy} onPress={() => setEditing(item)}>Sửa</Button>}
            <Button mode="text" icon={item.deletedAt ? "restore" : "delete-outline"} accessibilityLabel={`${item.deletedAt ? "Khôi phục" : "Xóa"} ${item.name}`}
              disabled={busy} onPress={() => void change(item)}>{item.deletedAt ? "Khôi phục" : "Xóa"}</Button>
          </View>
        </Card.Content>
      </Card>}
    />
  </ScreenFrame>;
}
