import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { z } from "zod";
import NutritionCard from "../../components/NutritionCard";
import { applyMealEdit } from "./meal-edit";
import { nutritionRows } from "./nutrition";
import { type StoredMeal, updateMeal } from "./meal-storage";
import NutritionCoverage from "./NutritionCoverage";

const numberInput = z.string().trim().regex(/^\d+([.,]\d+)?$/, "Nhập số hợp lệ, ví dụ 100 hoặc 100,5.")
  .transform((value) => Number(value.replace(",", "."))).pipe(z.number().finite().nonnegative().max(10000, "Tối đa 10.000."));

export default function MealEditor({ meal, onDone, onCancel }: { meal: StoredMeal; onDone: () => void; onCancel: () => void }) {
  const schema = z.object({
    name: z.string().trim().min(1, "Nhập tên món.").max(100, "Tối đa 100 ký tự."),
    notes: z.string().trim().max(300, "Tối đa 300 ký tự."),
    amount: numberInput, servings: numberInput,
  }).superRefine((values, ctx) => {
    if ((meal.source || meal.recipe) && values.amount <= 0) ctx.addIssue({ code: "custom", path: ["amount"], message: "Lượng ăn phải lớn hơn 0." });
    if (meal.recipe && (values.servings <= 0 || values.servings > 100)) ctx.addIssue({ code: "custom", path: ["servings"], message: "Số phần phải lớn hơn 0 và không quá 100." });
    if (meal.recipe && values.amount > values.servings) ctx.addIssue({ code: "custom", path: ["amount"], message: "Không vượt quá số phần của cả món." });
  });
  const saving = useRef(false);
  const { control, watch, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema), defaultValues: {
      name: meal.name, notes: meal.notes,
      amount: String(meal.recipe?.eaten ?? meal.source?.quantity ?? meal.calories),
      servings: String(meal.recipe?.servings ?? 1),
    },
  });
  const values = schema.safeParse(watch());
  const preview = values.success ? applyMealEdit(meal, values.data) : null;
  const fields = [
    { name: "name", label: "Tên món" },
    ...(meal.recipe ? [{ name: "servings", label: "Số phần của cả món" }] : []),
    { name: "amount", label: meal.recipe ? "Số phần đã ăn" : meal.source ? `Lượng đã dùng (${meal.source.unit})` : "Năng lượng (kcal)" },
    { name: "notes", label: "Ghi chú" },
  ] as { name: "name" | "amount" | "servings" | "notes"; label: string }[];
  async function save(values: z.output<typeof schema>) {
    if (saving.current) return;
    saving.current = true;
    try {
      await updateMeal(meal.id, values);
    } catch {
      saving.current = false;
      setError("root", { message: "Chưa lưu được thay đổi. Thử lại hoặc quay lại tải dữ liệu mới." }); return;
    }
    onDone();
  }
  return <View style={{ gap: 16 }}>
    <Text variant="titleLarge">Sửa món đã ghi</Text>
    <Text>{new Date(meal.createdAt).toLocaleString("vi-VN")}</Text>

    {fields.map(({ name, label }) => <Controller key={name} control={control} name={name} render={({ field: { ref, value, onChange, onBlur } }) => <View>
      <TextInput ref={ref} style={{ fontSize: 18 }} mode="outlined" label={label} accessibilityLabel={label} value={value} onChangeText={onChange} onBlur={onBlur}
        multiline={name === "notes"} keyboardType={name === "amount" || name === "servings" ? "decimal-pad" : "default"} error={!!errors[name]} disabled={isSubmitting} />
      {errors[name] && <HelperText type="error">{errors[name]?.message}</HelperText>}
    </View>} />)}
    {preview && <><Text variant="titleMedium">Sau sửa: {preview.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal</Text>
      <NutritionCard nutrients={nutritionRows([preview])} subtitle="Khẩu phần cập nhật" />
      <NutritionCoverage items={preview.recipe?.ingredients ?? [preview]} /></>}

    {errors.root && <HelperText type="error" accessibilityLiveRegion="polite">{errors.root.message}</HelperText>}
    <Button mode="contained" disabled={isSubmitting} loading={isSubmitting} onPress={() => void handleSubmit(save)()}>Lưu thay đổi</Button>
    <Button disabled={isSubmitting} onPress={onCancel}>Hủy sửa</Button>
  </View>;
}
