import { z } from "zod";
import { ingredientSchema } from "./meal-schema";
import { nutrientLabels, nutritionSchema } from "./nutrition";

export type Ingredient = z.infer<typeof ingredientSchema>;
export function calculateRecipe(ingredients: Ingredient[], servings: number, eaten: number) {
  z.array(ingredientSchema).min(1).max(50).parse(ingredients);
  if (!Number.isFinite(servings) || !Number.isFinite(eaten) || servings <= 0 || servings > 100 || eaten <= 0 || eaten > servings) {
    throw new Error("Số phần không hợp lệ.");
  }
  const ratio = eaten / servings;
  const calories = ingredients.reduce((sum, item) => sum + item.calories, 0) * ratio;
  const nutrition = nutritionSchema.parse(Object.fromEntries(nutrientLabels.map(({ key }) => [
    key,
    ingredients.some((item) => item.nutrition[key] === null) ? null :
      ingredients.reduce((sum, item) => sum + (item.nutrition[key] ?? 0), 0) * ratio,
  ])));
  return { calories, nutrition };
}
