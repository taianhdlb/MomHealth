import { useMemo, useState } from "react";
import { router } from "expo-router";
import { Linking, View } from "react-native";
import { Card, List, Searchbar, Text } from "react-native-paper";
import { AppButton as Button, AppSegments as SegmentedButtons } from "../../components/AppScreen";
import { getCatalogue } from "./catalogue-storage";
import type { Catalogue } from "./catalogue-parser";
import { useFocusedLoad } from "../use-focused-load";
import { type Food } from "./food-api";
import { foodSources, normalizeSearch, recipeSourceUrl } from "./food-sources";

export default function VietnamFoodSearch({ onSelect, ingredientsOnly = false }: { onSelect: (food: Food) => void; ingredientsOnly?: boolean }) {
  const [mode, setMode] = useState("foods");
  const [query, setQuery] = useState("");
  const [recipe, setRecipe] = useState<Catalogue["recipes"][number] | null>(null);
  const catalogue = useFocusedLoad(getCatalogue);
  const foods = catalogue.data?.foods ?? [];
  const recipes = catalogue.data?.recipes ?? [];
  const [limit, setLimit] = useState(20);
  const indexedFoods = useMemo(() => foods.map(food => ({ food, search: normalizeSearch(food.name) })), [foods]);
  const indexedRecipes = useMemo(() => recipes.map(recipe => ({ recipe, search: normalizeSearch(recipe.name) })), [recipes]);
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  const matchingFoods = mode === "foods" ? indexedFoods.filter(item => words.every(word => item.search.includes(word))).map(item => item.food) : [];
  const matchingRecipes = mode === "recipes" ? indexedRecipes.filter(item => words.every(word => item.search.includes(word))).map(item => item.recipe) : [];
  const count = mode === "foods" ? matchingFoods.length : matchingRecipes.length;
  return (
    <View style={{ gap: 12 }}>
      {catalogue.loading && <Text>Đang tải danh mục thực phẩm…</Text>}
      {!!catalogue.data?.warning && <Text>{catalogue.data.warning}</Text>}
      {!ingredientsOnly && <SegmentedButtons value={mode} onValueChange={(value) => { setMode(value); setRecipe(null); setLimit(20); }}
        buttons={[{ value: "foods", label: "Thực phẩm" }, { value: "recipes", label: "Công thức" }]} />}
      <Text>{mode === "foods" ? `${foods.length} thực phẩm · Dinh dưỡng trên 100 g` : `${recipes.length} công thức tham khảo · NutriCare`}</Text>
      <Searchbar value={query} maxLength={100} placeholder={mode === "foods" ? "Ví dụ: thịt bò, trứng gà" : "Ví dụ: cá, gà, canh"}
        onChangeText={(value) => { setQuery(value); setRecipe(null); setLimit(20); }} />
      {recipe ? <Card>
        <Card.Title title={recipe.name} titleNumberOfLines={3} subtitle="Công thức tham khảo · NutriCare" />
        <Card.Content>
          <Text variant="titleMedium">Nguyên liệu</Text>
          <Text selectable>{recipe.ingredients}</Text>
          <Text>Xác nhận nguyên liệu, lượng dùng và số phần để tính dinh dưỡng.</Text>
        </Card.Content>
        <Card.Actions>
          <Button onPress={() => setRecipe(null)}>Quay lại</Button>
          <Button onPress={() => { setRecipe(null); setMode("foods"); setQuery(""); setLimit(20); }}>Tra thực phẩm</Button>
        </Card.Actions>
        <Card.Content style={{ paddingBottom: 16 }}>
          <Button mode="contained" onPress={() => router.push({ pathname: "/compose-meal", params: { recipeId: recipe.id } })}>Tính món từ nguyên liệu</Button>
        </Card.Content>
      </Card> : <>
        <Text variant="bodySmall">{count === 0 ? "Không tìm thấy. Thử tên khác hoặc bỏ dấu tiếng Việt." : `Hiển thị ${Math.min(limit, count)} / ${count} kết quả`}</Text>
        {mode === "foods" ? matchingFoods.slice(0, limit).map((food) => <List.Item key={food.code} title={food.name} titleNumberOfLines={0}
          description={`${food.caloriesPer100} kcal / 100 g · ${food.brands}`} descriptionNumberOfLines={2}
          onPress={() => onSelect(food)} right={(props) => <List.Icon {...props} icon="chevron-right" />} />)
          : matchingRecipes.slice(0, limit).map((item) => <List.Item key={item.id} title={item.name} titleNumberOfLines={2}
            description="Công thức tham khảo" onPress={() => setRecipe(item)}
            right={(props) => <List.Icon {...props} icon="chevron-right" />} />)}
        {count > limit && <Button onPress={() => setLimit((value) => value + 20)}>Xem thêm</Button>}
      </>}

      <Button onPress={() => void Linking.openURL(mode === "foods" ? foodSources["vietnam-food-analysis"].url : recipeSourceUrl)}>Xem dữ liệu nguồn</Button>
    </View>
  );
}
