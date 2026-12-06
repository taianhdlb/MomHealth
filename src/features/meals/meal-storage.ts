import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";

import { type Meal, mealSchema } from "./meal-schema";
import { applyMealEdit, type MealEdit } from "./meal-edit";

const storageKey = "momhealth.meals.v1";
export const storedMealSchema = mealSchema.extend({
  calories: z.number().finite().nonnegative(),
  id: z.string().min(1),
  createdAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().optional(),
});
export type StoredMeal = z.infer<typeof storedMealSchema>;

export async function getMeals({ includeDeleted = false } = {}): Promise<StoredMeal[]> {
  const raw = await AsyncStorage.getItem(storageKey);
  // Dữ liệu hỏng phải báo lỗi, không coi như danh sách trống rồi ghi đè.
  const meals = raw === null ? [] : z.array(storedMealSchema).parse(JSON.parse(raw));
  return includeDeleted ? meals : meals.filter((meal) => !meal.deletedAt);
}

let pendingWrite: Promise<unknown> = Promise.resolve();

function writeMeals(transform: (meals: StoredMeal[]) => StoredMeal[]): Promise<void> {
  // Lần lưu sau đợi lần trước để hai thao tác không ghi đè nhau.
  const write = pendingWrite.then(async () => {
    const meals = await getMeals({ includeDeleted: true });
    const updated = z.array(storedMealSchema).parse(transform(meals));
    await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
  });
  pendingWrite = write.catch(() => undefined);
  return write;
}

export function saveMeal(meal: Meal): Promise<void> {
  return writeMeals((meals) => {
    const record = storedMealSchema.parse({
      ...meal,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
    });
    return [...meals, record];
  });
}

export function repeatMeal(id: string) {
  return writeMeals(meals => {
    const original = meals.find(meal => meal.id === id && !meal.deletedAt);
    if (!original) throw new Error("Không tìm thấy bữa ăn.");
    return [...meals, { ...original, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, createdAt: new Date().toISOString() }];
  });
}

export async function mergeMealBackup(incoming: StoredMeal[]) {
  const valid = z.array(storedMealSchema).parse(incoming);
  let added = 0;
  await writeMeals(meals => {
    const ids = new Set(meals.map(meal => meal.id));
    const next = [...meals];
    for (const meal of valid) {
      if (ids.has(meal.id)) continue;
      ids.add(meal.id); next.push(meal); added++;
    }
    return next;
  });
  return added;
}

function changeMeal(id: string, change: (meal: StoredMeal) => StoredMeal) {
  return writeMeals((meals) => {
    if (!meals.some((meal) => meal.id === id)) throw new Error("Không tìm thấy món đã ghi.");
    return meals.map((meal) => meal.id === id ? change(meal) : meal);
  });
}
export function updateMeal(id: string, values: MealEdit) {
  return changeMeal(id, (meal) => {
    if (meal.deletedAt) throw new Error("Món đã bị xóa. Hãy khôi phục trước khi sửa.");
    return applyMealEdit(meal, values);
  });
}
export function deleteMeal(id: string) {
  return changeMeal(id, (meal) => ({ ...meal, deletedAt: meal.deletedAt ?? new Date().toISOString() }));
}
export function restoreMeal(id: string) {
  return changeMeal(id, (meal) => {
    const { deletedAt, ...restored } = meal;
    return restored;
  });
}

export function mealsOnDate(meals: StoredMeal[], date = new Date()) {
  return meals.filter((meal) => new Date(meal.createdAt).toDateString() === date.toDateString())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function totalCalories(meals: StoredMeal[]) {
  return Math.round(meals.reduce((total, meal) => total + meal.calories, 0) * 100) / 100;
}
