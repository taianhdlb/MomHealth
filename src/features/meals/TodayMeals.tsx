import { router } from "expo-router";
import { View } from "react-native";
import { Card, List, Text } from "react-native-paper";
import { appColors, screenStyles, StateCard } from "../../components/AppScreen";

import CalorieCard from "../../components/CalorieCard";
import NutritionCard from "../../components/NutritionCard";
import { nutritionRows } from "./nutrition";
import { foodSources } from "./food-sources";
import { totalCalories } from "./meal-storage";
import { useTodayMeals } from "./use-today-meals";
import NutritionCoverage from "./NutritionCoverage";
import { getProfile } from "../profile/profile-storage";
import { useFocusedLoad } from "../use-focused-load";
import Suggestions from "../insights/Suggestions";

export default function TodayMeals() {
  const { meals, loading, error, retry } = useTodayMeals();
  const profile = useFocusedLoad(getProfile);
  if (loading) return <StateCard loading title="Đang đọc bữa ăn" />;
  if (error) return <StateCard title="Chưa đọc được bữa ăn" description="Dữ liệu vẫn được giữ nguyên. Hãy thử tải lại."
    icon="cloud-alert-outline" actionLabel="Thử lại" onAction={retry} />;

  return (
    <View style={{ gap: 16 }}>
      <CalorieCard current={totalCalories(meals)} hasMeals={meals.length > 0} target={profile.error || profile.loading ? null : profile.data?.calorieTarget} />
      {profile.error && <StateCard title="Chưa đọc được mục tiêu của bạn" actionLabel="Tải lại hồ sơ" onAction={profile.retry} />}
      {meals.length > 0 && <><NutritionCard nutrients={nutritionRows(meals)} /><NutritionCoverage items={meals} /></>}

      {meals.length === 0 ? <StateCard title="Chưa có bữa ăn hôm nay" description="Ghi bữa ăn đầu tiên để xem calories và dinh dưỡng từ khẩu phần của bạn."
        icon="food-outline" actionLabel="Ghi bữa ăn đầu tiên" onAction={() => router.push("/add-meal")} /> : <Card mode="outlined" style={screenStyles.card}>
        <Card.Content style={{ gap: 12, paddingVertical: 20 }}>
          <View style={{ gap: 6 }}>
            <Text variant="titleLarge" accessibilityRole="header">Bữa ăn hôm nay</Text>
            <Text style={screenStyles.muted}>{meals.length} món đã ghi</Text>
          </View>
          {meals.map((meal) => (
            meal.recipe ? <List.Accordion key={meal.id} title={meal.name} titleNumberOfLines={0} style={{ minHeight: 56, backgroundColor: appColors.surface }}
              description={`${meal.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal · ${meal.recipe.eaten}/${meal.recipe.servings} phần · ${meal.recipe.ingredients.length} nguyên liệu`}
              descriptionNumberOfLines={0}>
              <Text>Nguyên liệu</Text>
              {meal.recipe.ingredients.map((item, index) => <List.Item key={index} title={item.name} titleNumberOfLines={0}
                description={`${item.source.quantity} ${item.source.unit} · ${foodSources[item.source.provider].label}`} descriptionNumberOfLines={0} />)}
              {meal.recipe.referenceId && <Text variant="bodySmall">Công thức tham khảo: NutriCare.</Text>}
            </List.Accordion> :
            <List.Item
              key={meal.id}
              title={meal.name}
              titleNumberOfLines={0}
              description={`${meal.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal · ${new Date(meal.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}${meal.source ? `\n${meal.source.quantity} ${meal.source.unit} · ${foodSources[meal.source.provider].label}` : "\nNhập thủ công"}${meal.notes ? `\n${meal.notes}` : ""}`}
              descriptionNumberOfLines={0}
              left={(props) => <List.Icon {...props} icon="food" color={appColors.primary} />}
            />
          ))}
        </Card.Content>
      </Card>}
      {!profile.loading && !profile.error && profile.data && <Suggestions meals={meals} profile={profile.data} />}
    </View>
  );
}
