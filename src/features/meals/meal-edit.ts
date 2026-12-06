import { z } from "zod";
import type { StoredMeal } from "./meal-storage";
import { nutritionSchema, nutrientLabels } from "./nutrition";
import { calculateRecipe } from "./recipe-calculation";

export const mealEditSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên món.").max(100, "Tối đa 100 ký tự."),
  notes: z.string().trim().max(300, "Tối đa 300 ký tự."),
  amount: z.number().finite().nonnegative().max(10000),
  servings: z.number().positive().max(100).optional(),
});
export type MealEdit = z.infer<typeof mealEditSchema>;

export function applyMealEdit(meal: StoredMeal, input: MealEdit): StoredMeal {
  const values = mealEditSchema.parse(input);
  const updated = { ...meal, name: values.name, notes: values.notes };
  if (meal.recipe) {
    const servings = values.servings ?? meal.recipe.servings;
    return { ...updated, ...calculateRecipe(meal.recipe.ingredients, servings, values.amount),
      recipe: { ...meal.recipe, servings, eaten: values.amount } };
  }
  if (meal.source) {
    if (values.amount <= 0) throw new Error("Lượng ăn phải lớn hơn 0.");
    const ratio = values.amount / meal.source.quantity;
    const nutrition = meal.nutrition ? nutritionSchema.parse(Object.fromEntries(nutrientLabels.map(({ key }) => [
      key, meal.nutrition![key] === null ? null : meal.nutrition![key]! * ratio,
    ]))) : undefined;
    return { ...updated, calories: meal.calories * ratio, nutrition, source: { ...meal.source, quantity: values.amount } };
  }
  return { ...updated, calories: values.amount };
}
