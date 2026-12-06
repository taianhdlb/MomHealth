export type FoodProvider = "open-food-facts" | "vietnam-food-analysis";
export const foodSources = {
  "open-food-facts": { label: "Open Food Facts", url: "https://world.openfoodfacts.org" },
  "vietnam-food-analysis": {
    label: "Bảng thực phẩm Việt",
    url: "https://github.com/nguyenkhangme/Vietnamese-Food-Nutrition-Analysis/blob/3e62770d874a6665137b9fd6fe25b63ff016556d/data/data.csv",
  },
} as const;
export const recipeSourceUrl = "https://github.com/technoob05/NutriCare_Agents/blob/d0993d0cc48b777ba70479877627fa54a10459fe/public/data/vn_food_translated.csv";

export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
}
export function matchesFood(name: string, query: string) {
  const normalized = normalizeSearch(name);
  return normalizeSearch(query).split(/\s+/).filter(Boolean).every((word) => normalized.includes(word));
}
