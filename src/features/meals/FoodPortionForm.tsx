import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Keyboard, Linking, View } from "react-native";
import { Card, HelperText, List, Text, TextInput } from "react-native-paper";
import { AppButton as Button, AppSegments as SegmentedButtons } from "../../components/AppScreen";
import { z } from "zod";
import NutritionCard from "../../components/NutritionCard";
import { type Food, portionOf } from "./food-api";
import { saveMeal } from "./meal-storage";
import { nutritionRows } from "./nutrition";
import { foodSources } from "./food-sources";
import { type Meal } from "./meal-schema";
import NutritionCoverage from "./NutritionCoverage";

const formSchema = z.object({
  quantity: z.string().trim().regex(/^\d+([.,]\d+)?$/, "Nhập lượng dùng hợp lệ, ví dụ 30 hoặc 30,5.")
    .transform((value) => Number(value.replace(",", ".")))
    .pipe(z.number().positive("Lượng dùng phải lớn hơn 0.").max(10000, "Tối đa 10.000 g/ml mỗi lần ghi.")),
  unit: z.enum(["g", "ml"], { error: "Chọn đơn vị theo nhãn sản phẩm." }),
  notes: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự."),
});

export default function FoodPortionForm({ food, onChangeFood, onAdd }: { food: Food; onChangeFood: () => void; onAdd?: (meal: Meal) => void }) {
  const saving = useRef(false);
  const { control, watch, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema), defaultValues: { quantity: "100", notes: "", ...(food.basis === "g" ? { unit: "g" as const } : {}) },
  });
  const parsed = formSchema.safeParse(watch());
  const preview = parsed.success ? portionOf(food, parsed.data.quantity) : null;

  async function submit(values: z.output<typeof formSchema>) {
    if (saving.current) return;
    saving.current = true;
    Keyboard.dismiss();
    try {
      const meal: Meal = {
        name: food.name, notes: values.notes, ...portionOf(food, values.quantity),
        source: { provider: food.provider, code: food.code, quantity: values.quantity, unit: food.basis === "g" ? "g" : values.unit },
      };
      if (onAdd) { onAdd(meal); return; }
      await saveMeal(meal);
    } catch {
      saving.current = false;
      setError("root", { message: "Chưa lưu được bữa ăn. Thông tin vẫn còn, hãy thử lại." });
      return;
    }
    router.dismissTo("/");
  }
  return (
    <View style={{ gap: 16 }}>
      <Card>
        <Card.Title title={food.name} titleNumberOfLines={3} subtitle={food.brands || undefined} subtitleNumberOfLines={2} />
        <Card.Content>
          <Text>{food.caloriesPer100.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal / {food.basis === "g" ? "100 g phần ăn được" : "100 g hoặc ml theo nhãn"}</Text>
          <Text>{food.basis === "g" ? "Khối lượng phần ăn được, theo trạng thái thực phẩm đã chọn." : "Chọn đơn vị và trạng thái sản phẩm theo nhãn. Không quy đổi g sang ml."}</Text>
        </Card.Content>
        <Card.Actions><Button onPress={() => void Linking.openURL(food.provider === "open-food-facts" ? `https://world.openfoodfacts.org/product/${food.code}` : foodSources[food.provider].url)}>Xem nguồn</Button></Card.Actions>
      </Card>
      <Controller control={control} name="unit" render={({ field }) => (
        <View>
          <SegmentedButtons value={field.value ?? ""} onValueChange={field.onChange}
            buttons={[{ value: "g", label: "Gram (g)", disabled: isSubmitting }, { value: "ml", label: "Mililít (ml)", disabled: isSubmitting || food.basis === "g" }]} />
          {errors.unit && <HelperText type="error">{errors.unit.message}</HelperText>}
        </View>
      )} />
      <Controller control={control} name="quantity" render={({ field: { ref, value, onChange, onBlur } }) => (
        <View>
          <TextInput style={{ fontSize: 18 }} ref={ref} mode="outlined" label={onAdd ? "Lượng dùng cho cả món" : "Lượng đã dùng"} accessibilityLabel={onAdd ? "Lượng dùng cho cả món" : "Lượng đã dùng"} value={value} onChangeText={onChange} onBlur={onBlur}
            keyboardType="decimal-pad" error={!!errors.quantity} disabled={isSubmitting} />
          {errors.quantity && <HelperText type="error">{errors.quantity.message}</HelperText>}
        </View>
      )} />
      {preview && <>
        <Text variant="titleMedium">Khẩu phần: {preview.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal</Text>

        <NutritionCard nutrients={nutritionRows([preview])} subtitle={`Ước tính cho ${parsed.success ? `${parsed.data.quantity.toLocaleString("vi-VN")} ${parsed.data.unit}` : "lượng đã dùng"}`} />
        <NutritionCoverage items={[{ name: food.name, nutrition: preview.nutrition }]} />
        <List.Accordion title="Dinh dưỡng trên 100 g/ml" titleNumberOfLines={2}>
          <NutritionCard nutrients={nutritionRows([{ nutrition: food.nutritionPer100 }])} subtitle={`Dữ liệu nguồn cho 100 ${parsed.success ? parsed.data.unit : "g/ml"}`} />
        </List.Accordion>
      </>}
      <Controller control={control} name="notes" render={({ field: { ref, value, onChange, onBlur } }) => (
        <View>
          <TextInput style={{ fontSize: 18 }} ref={ref} mode="outlined" label="Ghi chú (không bắt buộc)" value={value} onChangeText={onChange}
            onBlur={onBlur} multiline disabled={isSubmitting} error={!!errors.notes} />
          {errors.notes && <HelperText type="error">{errors.notes.message}</HelperText>}
        </View>
      )} />
      {errors.root && <HelperText type="error" accessibilityLiveRegion="polite">{errors.root.message}</HelperText>}
      <Button mode="contained" onPress={() => void handleSubmit(submit)()} loading={isSubmitting} disabled={isSubmitting}>{onAdd ? "Thêm vào món" : "Lưu bữa ăn"}</Button>
      <Button onPress={onChangeFood} disabled={isSubmitting}>Đổi thực phẩm</Button>
    </View>
  );
}
