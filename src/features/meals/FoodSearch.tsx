import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { HelperText, List, Searchbar, Text } from "react-native-paper";
import { AppButton as Button } from "../../components/AppScreen";
import { type Food, searchFoods } from "./food-api";

export default function FoodSearch({ onSelect }: { onSelect: (food: Food) => void }) {
  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function search() {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true); setError(""); setFoods([]); setSearched(false);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; request.abort(); }, 20_000);
    try {
      const results = await searchFoods(query, request.signal);
      if (controller.current === request && !request.signal.aborted) {
        setFoods(results); setSearched(true);
      }
    } catch (err) {
      if (controller.current === request && (!request.signal.aborted || timedOut)) {
        setError(timedOut ? "Nguồn dữ liệu phản hồi chậm. Hãy tìm lại." : err instanceof TypeError ? "Không kết nối được. Kiểm tra mạng rồi thử lại." : err instanceof Error ? err.message : "Không tìm được dữ liệu.");
      }
    } finally {
      clearTimeout(timer);
      if (controller.current === request) setLoading(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <Text>Tìm theo tên sản phẩm hoặc thương hiệu.</Text>
      <Searchbar placeholder="Ví dụ: Nutella, Vinamilk" value={query} maxLength={100}
        onChangeText={(value) => {
          controller.current?.abort(); controller.current = null;
          setQuery(value); setFoods([]); setSearched(false); setError(""); setLoading(false);
        }} onSubmitEditing={search} />
      <Button mode="contained-tonal" onPress={search} loading={loading} disabled={loading || query.trim().length < 2}>Tìm sản phẩm</Button>
      {!!error && <HelperText type="error" accessibilityLiveRegion="polite">{error}</HelperText>}
      {searched && foods.length === 0 && <Text>Không có sản phẩm đủ dữ liệu calories trong kết quả này. Thử tên hoặc nhãn hiệu khác.</Text>}
      {foods.map((food) => <List.Item key={food.code} title={food.name} titleNumberOfLines={2}
        description={`${food.brands} · ${food.code}\n${food.caloriesPer100.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} kcal / 100 g hoặc ml theo nhãn`}
        descriptionNumberOfLines={3} onPress={() => onSelect(food)} right={(props) => <List.Icon {...props} icon="chevron-right" />} />)}
      <Text variant="bodySmall">Nguồn: Open Food Facts · ODbL</Text>
      <Button onPress={() => void Linking.openURL("https://world.openfoodfacts.org")}>Nguồn: Open Food Facts</Button>
    </View>
  );
}
