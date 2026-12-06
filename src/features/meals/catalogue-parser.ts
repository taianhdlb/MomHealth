import Papa from "papaparse";
import { z } from "zod";
import { nutritionSchema } from "./nutrition";

export const catalogueFoodSchema = z.object({ code: z.string().min(1), name: z.string().min(1).max(200), brands: z.string(),
  provider: z.literal("vietnam-food-analysis"), basis: z.literal("g"), caloriesPer100: z.number().finite().nonnegative().max(1000), nutritionPer100: nutritionSchema });
export const catalogueRecipeSchema = z.object({ id: z.string().min(1), name: z.string().min(1).max(500), ingredients: z.string().min(1).max(30000) });
export const catalogueSchema = z.object({
  version: z.literal(1), fetchedAt: z.iso.datetime(),
  foods: z.array(catalogueFoodSchema).length(162), recipes: z.array(catalogueRecipeSchema).length(2345),
});
export type Catalogue = z.infer<typeof catalogueSchema>;
function rows(csv: string, required: string[]) {
  if (csv.length > 10000000) throw new Error("Dữ liệu nguồn quá lớn.");
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true });
  if (parsed.errors.length || required.some(key => !parsed.meta.fields?.includes(key))) throw new Error("Cấu trúc nguồn đã thay đổi.");
  return parsed.data;
}
function amount(input: string | undefined, unit = "g"): number | null {
  if (!input?.trim()) return null;
  const match = input.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|mg)?$/);
  if (!match) throw new Error("Giá trị dinh dưỡng không hợp lệ.");
  let value = Number(match[1].replace(",", "."));
  if (match[2] && match[2] !== unit) value *= match[2] === "g" ? 1000 : 0.001;
  return value;
}
export function parseCatalogue(foodCsv: string, recipeCsv: string, fetchedAt = new Date().toISOString()): Catalogue {
  const nutrient = (input: string, unit = "g") => amount(input, unit) || null;
  const foods = rows(foodCsv, ["TÊN THỨC ĂN", "Calories (kcal)", "Protein (g)", "Fat (g)", "Carbonhydrates (g)", "Chất xơ (g)", "Natri (mg)"]).map((row, index) => ({
    code: `vn-${index + 1}`, name: row["TÊN THỨC ĂN"].trim(), brands: row["Loại"] ?? "", provider: "vietnam-food-analysis", basis: "g",
    caloriesPer100: amount(row["Calories (kcal)"]), nutritionPer100: {
      protein: nutrient(row["Protein (g)"]), carbs: nutrient(row["Carbonhydrates (g)"]), fat: nutrient(row["Fat (g)"]),
      fiber: nutrient(row["Chất xơ (g)"]), sodium: nutrient(row["Natri (mg)"], "mg"), sugars: null,
    },
  }));
  const recipes = rows(recipeCsv, ["Tiêu đề", "Nguyên liệu"]).flatMap((row, index) => row["Tiêu đề"]?.trim() && row["Nguyên liệu"]?.trim()
    ? [{ id: `nutricare-${index + 1}`, name: row["Tiêu đề"].trim(), ingredients: row["Nguyên liệu"].trim() }] : []);
  return catalogueSchema.parse({ version: 1, fetchedAt, foods, recipes });
}
