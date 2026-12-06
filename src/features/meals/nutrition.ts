import { z } from "zod";

const amount = z.number().finite().nonnegative().nullable();
export const nutritionSchema = z.object({
  protein: amount,
  carbs: amount,
  fat: amount,
  fiber: amount,
  sugars: amount,
  sodium: amount,
});
export type Nutrition = z.infer<typeof nutritionSchema>;
export const nutrientLabels = [
  { key: "protein", name: "Protein", unit: "g" },
  { key: "carbs", name: "Carbohydrate", unit: "g" },
  { key: "fat", name: "Chất béo", unit: "g" },
  { key: "fiber", name: "Chất xơ", unit: "g" },
  { key: "sugars", name: "Đường", unit: "g" },
  { key: "sodium", name: "Natri", unit: "mg" },
] as const;

export function scaleNutrition(nutrition: Nutrition, quantity: number): Nutrition {
  return nutritionSchema.parse(Object.fromEntries(
    nutrientLabels.map(({ key }) => [key, nutrition[key] === null ? null : nutrition[key] * quantity / 100]),
  ));
}

export function nutritionRows(meals: { nutrition?: Nutrition }[]) {
  return nutrientLabels.map(({ key, name, unit }) => {
    const values = meals.map((meal) => meal.nutrition?.[key]);
    const known = values.filter((value): value is number => value !== null && value !== undefined);
    const total = known.reduce((sum, value) => sum + value, 0);
    const partial = known.length < meals.length;
    return {
      name,
      value: meals.length > 0 && known.length === 0 ? "Chưa có dữ liệu" :
        `${total.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} ${unit}${partial ? " (chưa đủ)" : ""}`,
    };
  });
}

// Độ đầy đủ của dữ liệu, không phải đánh giá món ăn tốt/xấu.
export function nutritionCoverage(items: { name: string; nutrition?: Nutrition }[]) {
  return nutrientLabels.map(({ key, name }) => ({
    key, name,
    missing: items.filter((item) => item.nutrition?.[key] == null).map((item) => item.name),
  }));
}
