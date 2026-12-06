import AsyncStorage from "@react-native-async-storage/async-storage";
import foods from "./data/vietnam-foods.json";
import recipes from "./data/nutricare-recipes.json";
import { catalogueSchema, parseCatalogue, type Catalogue } from "./catalogue-parser";

export const catalogueUrls = [
  "https://raw.githubusercontent.com/nguyenkhangme/Vietnamese-Food-Nutrition-Analysis/3e62770d874a6665137b9fd6fe25b63ff016556d/data/data.csv",
  "https://raw.githubusercontent.com/technoob05/NutriCare_Agents/d0993d0cc48b777ba70479877627fa54a10459fe/public/data/vn_food_translated.csv",
] as const;
const key = "momhealth.catalogue.v1";
const bundled = { foods: foods.map(food => ({ ...food, provider: "vietnam-food-analysis" as const, basis: "g" as const })), recipes };
let cachedRaw: string | undefined;
let cachedCatalogue: Catalogue | undefined;
export async function getCatalogue() {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw !== null) {
      if (raw !== cachedRaw || !cachedCatalogue) {
        cachedCatalogue = catalogueSchema.parse(JSON.parse(raw));
        cachedRaw = raw;
      }
      return { ...cachedCatalogue, warning: "" };
    }
  } catch { return { ...bundled, fetchedAt: null, warning: "Không đọc được bản tải về; đang dùng dữ liệu có sẵn trong app." }; }
  return { ...bundled, fetchedAt: null, warning: "" };
}
let currentDownload: Promise<Catalogue> | undefined;
export function refreshCatalogue() {
  if (currentDownload) return currentDownload;
  currentDownload = download().finally(() => { currentDownload = undefined; });
  return currentDownload;
}
async function download() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const [foodCsv, recipeCsv] = await Promise.all(catalogueUrls.map(async url => {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("Chưa tải được dữ liệu GitHub.");
      return response.text();
    }));
    const catalogue = parseCatalogue(foodCsv, recipeCsv);
    await AsyncStorage.setItem(key, JSON.stringify(catalogue));
    return catalogue;
  } finally { clearTimeout(timer); controller.abort(); }
}
