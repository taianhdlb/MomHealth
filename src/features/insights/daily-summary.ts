import type { StoredMeal } from "../meals/meal-storage";
import { healthRecordDate, type HealthRecord } from "../health/health-schema";
import { nutrientLabels } from "../meals/nutrition";
import type { Profile } from "../profile/profile-storage";

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function summarizeDays(meals: StoredMeal[], health: HealthRecord[], count: number, now = new Date()) {
  if (!Number.isInteger(count) || count < 1 || count > 366 || !Number.isFinite(now.getTime())) throw new Error("Khoảng ngày không hợp lệ.");
  const mealsByDay = new Map<string, StoredMeal[]>();
  const healthByDay = new Map<string, HealthRecord[]>();
  for (const meal of meals) {
    if (meal.deletedAt) continue;
    const key = dateKey(new Date(meal.createdAt));
    const entries = mealsByDay.get(key) ?? [];
    entries.push(meal); mealsByDay.set(key, entries);
  }
  for (const record of health) {
    if (record.deletedAt) continue;
    const key = dateKey(healthRecordDate(record));
    const entries = healthByDay.get(key) ?? [];
    entries.push(record); healthByDay.set(key, entries);
  }
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - index, 12);
    const key = dateKey(date);
    const entries = mealsByDay.get(key) ?? [];
    const measurements = (healthByDay.get(key) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { key, date, meals: entries, measurements,
      calories: entries.length ? Math.round(entries.reduce((sum, meal) => sum + meal.calories, 0) * 100) / 100 : null,
    };
  });
}
export function recordedAverage(days: ReturnType<typeof summarizeDays>) {
  const known = days.filter(day => day.calories !== null);
  return known.length ? Math.round(known.reduce((sum, day) => sum + day.calories!, 0) / known.length * 100) / 100 : null;
}
const format = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
export function mealInsights(meals: StoredMeal[], profile: Profile) {
  const active = meals.filter(meal => !meal.deletedAt);
  if (!active.length) return ["Chưa ghi bữa ăn trong ngày này."];
  const calories = active.reduce((sum, meal) => sum + meal.calories, 0);
  const messages = [`${active.length} món đã ghi · ${format(calories)} kcal.`];
  if (profile.calorieTarget !== null) {
    const delta = calories - profile.calorieTarget;
    messages.push(delta > 0 ? `Năng lượng đã ghi vượt mục tiêu ${format(delta)} kcal.`
      : `Năng lượng đã ghi tương đương ${format(calories / profile.calorieTarget * 100)}% mục tiêu.`);
  } else messages.push("Chưa đặt mục tiêu calories.");
  const missing = nutrientLabels.filter(({ key }) => active.some(meal => meal.nutrition?.[key] == null));
  if (missing.length) messages.push(`Dữ liệu chưa đầy đủ: ${missing.map(row => row.name).join(", ")}.`);
  if (profile.sodiumLimit !== null) {
    const sodium = active.reduce((sum, meal) => sum + (meal.nutrition?.sodium ?? 0), 0);
    const partial = active.some(meal => meal.nutrition?.sodium == null);
    messages.push(sodium >= profile.sodiumLimit
      ? `Natri đã biết ${format(sodium)} mg${partial ? " (chưa đủ dữ liệu)" : ""}, đã chạm hoặc vượt giới hạn ${format(profile.sodiumLimit)} mg.`
      : `Natri đã biết ${format(sodium)} mg so với giới hạn ${format(profile.sodiumLimit)} mg. ${partial ? "Dữ liệu chưa đầy đủ, chưa thể kết luận ở dưới giới hạn." : "Tính trên các món đã ghi."}`);
  }
  return messages;
}
export const healthyDietUrl = "https://www.who.int/news-room/fact-sheets/detail/healthy-diet";
export const generalSuggestions = {
  balanced: "Đa dạng thực phẩm với rau, trái cây, các loại đậu, ngũ cốc nguyên hạt và nguồn đạm nạc.",
  salt: "Chú ý lượng muối trong gia vị, nước chấm và thực phẩm chế biến; so sánh natri trên nhãn khi chọn sản phẩm.",
  fiber: "Ưu tiên rau, trái cây, các loại đậu và ngũ cốc nguyên hạt trong bữa ăn đa dạng.",
} as const;
