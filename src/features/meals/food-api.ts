import { z } from "zod";
import { type Nutrition, scaleNutrition } from "./nutrition";
import { type FoodProvider } from "./food-sources";

export type Food = {
  code: string;
  name: string;
  brands: string;
  caloriesPer100: number;
  nutritionPer100: Nutrition;
  provider: FoodProvider;
  basis: "g" | "label";
};
const productSchema = z.object({
  code: z.string().regex(/^\d+$/),
  product_name: z.string().trim().min(1),
  brands: z.string().optional(),
  nutriments: z.record(z.string(), z.unknown()),
});

export function parseFood(raw: unknown): Food | null {
  const result = productSchema.safeParse(raw);
  if (!result.success) return null;
  const { code, product_name, brands, nutriments: n } = result.data;
  const value = (key: string) => {
    const number = n[key];
    return typeof number === "number" && Number.isFinite(number) && number >= 0 && number <= 100000 ? number : null;
  };
  // energy-kcal là kcal; energy là kJ, cần đổi đơn vị trước khi dùng.
  const kj = value("energy_100g");
  const calories = value("energy-kcal_100g") ?? (kj === null ? null : kj / 4.184);
  if (calories === null || calories > 1000) return null;
  const sodium = value("sodium_100g");
  return {
    provider: "open-food-facts", basis: "label",
    code, name: product_name.slice(0, 100), brands: brands ?? "",
    caloriesPer100: calories,
    nutritionPer100: {
      protein: value("proteins_100g"), carbs: value("carbohydrates_100g"),
      fat: value("fat_100g"), fiber: value("fiber_100g"), sugars: value("sugars_100g"),
      sodium: sodium === null ? null : sodium * 1000,
    },
  };
}

export function portionOf(food: Food, quantity: number) {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10000) throw new Error("Khẩu phần không hợp lệ.");
  return { calories: food.caloriesPer100 * quantity / 100, nutrition: scaleNutrition(food.nutritionPer100, quantity) };
}

const cache = new Map<string, { expires: number; foods: Food[] }>();
let lastRequest = 0;

export async function searchFoods(query: string, signal: AbortSignal): Promise<Food[]> {
  const term = query.trim();
  if (term.length < 2) throw new Error("Nhập ít nhất 2 ký tự.");
  const cached = cache.get(term.toLowerCase());
  if (cached && cached.expires > Date.now()) return cached.foods;
  if (Date.now() - lastRequest < 6500) throw new Error("Hãy đợi vài giây rồi tìm lại.");
  lastRequest = Date.now();
  const params = new URLSearchParams({
    search_terms: term, search_simple: "1", action: "process", json: "1", page_size: "20",
    fields: "code,product_name,brands,nutriments", app_name: "MomHealth", app_version: "1.0",
  });
  const response = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, {
    signal, headers: { "User-Agent": "MomHealth/1.0" },
  });
  if (!response.ok) throw new Error(response.status === 429 ? "Nguồn dữ liệu đang giới hạn truy cập. Hãy thử lại sau một phút." : "Chưa kết nối được nguồn dữ liệu. Hãy thử lại.");
  const raw = await response.json().catch(() => null);
  const parsed = z.object({ products: z.array(z.unknown()) }).safeParse(raw);
  if (!parsed.success) throw new Error("Nguồn trả dữ liệu chưa đọc được. Hãy thử lại sau.");
  const data = parsed.data;
  const foods = Array.from(new Map(data.products.map(parseFood)
    .filter((food): food is Food => food !== null).map((food) => [food.code, food])).values());
  if (cache.size >= 30) cache.clear();
  cache.set(term.toLowerCase(), { expires: Date.now() + 300_000, foods });
  return foods;
}
