import { z } from "zod";
const numeric = z.string().trim().regex(/^\d+([.,]\d+)?$/, "Nhập số hợp lệ, ví dụ 6,2.")
  .transform((value) => Number(value.replace(",", "."))).pipe(z.number().positive("Phải lớn hơn 0.").max(9999, "Kiểm tra lại số đã nhập."));
const integer = numeric.pipe(z.number().int("Nhập số nguyên trên máy đo.").max(999, "Kiểm tra lại số đã nhập."));
export const pressureForm = z.object({ systolic: integer, diastolic: integer, pulse: z.union([z.literal(""), integer]), notes: z.string().trim().max(300, "Tối đa 300 ký tự.") })
  .refine((value) => value.systolic > value.diastolic, { path: ["systolic"], message: "Kiểm tra lại tâm thu và tâm trương." });
export const glucoseForm = z.object({ value: numeric, unit: z.enum(["mmol/L", "mg/dL"]), context: z.enum(["fasting", "before", "after", "other"]), notes: z.string().trim().max(300, "Tối đa 300 ký tự.") });


