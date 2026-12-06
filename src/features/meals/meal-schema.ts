import { z } from "zod";
import { nutritionSchema } from "./nutrition";

export const sourceSchema = z.object({
  provider: z.enum(["open-food-facts", "vietnam-food-analysis"]),
  code: z.string().min(1),
  quantity: z.number().positive().max(10000),
  unit: z.enum(["g", "ml"]),
});
export const ingredientSchema = z.object({
  name: z.string().trim().min(1).max(100),
  calories: z.number().finite().nonnegative(),
  nutrition: nutritionSchema,
  source: sourceSchema,
});

export const mealSchema = z.object({
  name: z.string().trim().min(1, "Hãy nhập tên món ăn.").max(100, "Tối đa 100 ký tự."),
  calories: z.string().trim()
    .min(1, "Hãy nhập lượng calories.")
    .regex(/^\d+([.,]\d+)?$/, "Nhập số không âm, ví dụ 350 hoặc 350,5.")
    .transform((value) => Number(value.replace(",", ".")))
    .pipe(z.number().finite("Số quá lớn.")),
  notes: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự."),
  nutrition: nutritionSchema.optional(),
  source: sourceSchema.optional(),
  recipe: z.object({
    ingredients: z.array(ingredientSchema).min(1).max(50),
    servings: z.number().positive().max(100),
    eaten: z.number().positive().max(100),
    referenceId: z.string().optional(),
  }).refine((value) => value.eaten <= value.servings, "Số phần ăn không vượt quá cả món.").optional(),
});

export type MealFormValues = z.input<typeof mealSchema>;
export type Meal = z.output<typeof mealSchema>;
