import { zodResolver } from "@hookform/resolvers/zod";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";
import { Card, Checkbox, HelperText, Text, TextInput } from "react-native-paper";
import { z } from "zod";
import AppScreen, { AppButton as Button, AppSegments as SegmentedButtons, appColors, ScreenIntro, SectionCard, screenStyles, StateCard } from "../components/AppScreen";
import NutritionCard from "../components/NutritionCard";
import NutritionCoverage from "../features/meals/NutritionCoverage";
import FoodPortionForm from "../features/meals/FoodPortionForm";
import FoodSearch from "../features/meals/FoodSearch";
import VietnamFoodSearch from "../features/meals/VietnamFoodSearch";
import recipes from "../features/meals/data/nutricare-recipes.json";
import { type Food } from "../features/meals/food-api";
import { ingredientSchema } from "../features/meals/meal-schema";
import { saveMeal } from "../features/meals/meal-storage";
import { nutritionRows } from "../features/meals/nutrition";
import { calculateRecipe, type Ingredient } from "../features/meals/recipe-calculation";

const count = z.string().trim().regex(/^\d+([.,]\d+)?$/, "Nhập số phần hợp lệ.")
  .transform((value) => Number(value.replace(",", "."))).pipe(z.number().positive("Phải lớn hơn 0.").max(100, "Tối đa 100 phần."));
const fieldsSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên món.").max(100, "Tối đa 100 ký tự."),
  servings: count, eaten: count,
  complete: z.boolean().refine(Boolean, "Hãy xác nhận đã thêm đủ nguyên liệu."),
}).refine((value) => value.eaten <= value.servings, { path: ["eaten"], message: "Không vượt quá số phần của cả món." });

export default function ComposeMealScreen() {
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>();
  const reference = recipes.find((recipe) => recipe.id === recipeId);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [food, setFood] = useState<Food | null>(null);
  const [source, setSource] = useState("vn");
  const saving = useRef(false);
  const { control, watch, setValue, setError, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof fieldsSchema>, unknown, z.output<typeof fieldsSchema>>({
    resolver: zodResolver(fieldsSchema), defaultValues: { name: reference?.name.slice(0, 100) ?? "", servings: "1", eaten: "1", complete: false },
  });
  const values = fieldsSchema.safeParse({ ...watch(), complete: true });
  const preview = values.success && ingredients.length ? calculateRecipe(ingredients, values.data.servings, values.data.eaten) : null;
  async function save(values: z.output<typeof fieldsSchema>) {
    if (saving.current) return;
    if (!ingredients.length) { setError("root", { message: "Thêm ít nhất một nguyên liệu." }); return; }
    saving.current = true;
    try {
      await saveMeal({ name: values.name, notes: "", ...calculateRecipe(ingredients, values.servings, values.eaten),
        recipe: { ingredients, servings: values.servings, eaten: values.eaten, ...(reference ? { referenceId: reference.id } : {}) },
      });
    } catch {
      saving.current = false;
      setError("root", { message: "Chưa lưu được món. Nội dung vẫn còn để thử lại." }); return;
    }
    router.dismissTo("/");
  }
  return <AppScreen keyboard>
    {choosing ? <>
      <ScreenIntro eyebrow="NGUYÊN LIỆU" title="Thêm nguyên liệu" description="Chọn thực phẩm và nhập lượng dùng cho cả món." />
      {food ? <FoodPortionForm food={food} onChangeFood={() => setFood(null)} onAdd={(meal) => {
        const item = ingredientSchema.parse(meal);
        setIngredients((current) => [...current, item]); setValue("complete", false); setFood(null); setChoosing(false);
      }} /> : <>
        <SegmentedButtons value={source} onValueChange={setSource} buttons={[
          { value: "vn", label: "Thực phẩm Việt", style: screenStyles.control },
          { value: "off", label: "Đóng gói", style: screenStyles.control },
        ]} />
        {source === "vn" ? <VietnamFoodSearch ingredientsOnly onSelect={setFood} /> : <FoodSearch onSelect={setFood} />}
      </>}
      <Button mode="outlined" icon="arrow-left" onPress={() => { setFood(null); setChoosing(false); }}>Về món đang tạo</Button>
    </> : <>
      <ScreenIntro eyebrow="MÓN NHIỀU NGUYÊN LIỆU" title="Tạo món ăn" description="Tính theo nguyên liệu và số phần; chưa tính hao hụt chế biến." />
      {reference && <SectionCard title="Công thức tham khảo" description="Nguồn: NutriCare">
        <Text selectable>{reference.ingredients}</Text>
        <Text style={screenStyles.muted}>Xác nhận nguyên liệu và lượng dùng thực tế.</Text>
      </SectionCard>}
      <SectionCard title="Món ăn và khẩu phần" description="Số phần đã ăn không vượt quá số phần của cả món.">
        {([{ name: "name", label: "Tên món" }, { name: "servings", label: "Số phần của cả món" }, { name: "eaten", label: "Số phần đã ăn" }] as const).map(({ name, label }) => (
          <Controller key={name} control={control} name={name} render={({ field: { ref, value, onChange, onBlur } }) => <View style={{ gap: 6 }}>
            <Text variant="bodyLarge">{label}</Text>
            <TextInput style={screenStyles.input} ref={ref} mode="outlined" accessibilityLabel={label} value={value} onChangeText={onChange} onBlur={onBlur}
              disabled={isSubmitting} keyboardType={name === "name" ? "default" : "decimal-pad"} error={!!errors[name]} />
            {errors[name] && <HelperText type="error" accessibilityLiveRegion="polite">{errors[name]?.message}</HelperText>}
          </View>} />
        ))}
      </SectionCard>
      <View style={{ gap: 12 }}>
        <Text variant="titleLarge" accessibilityRole="header">Nguyên liệu cho cả món</Text>
        {ingredients.length === 0 && <StateCard title="Chưa có nguyên liệu" description="Thêm từng thực phẩm và lượng dùng thực tế để tính dinh dưỡng." icon="bowl-mix-outline" />}
        {ingredients.map((item, index) => <Card key={index} mode="outlined" style={screenStyles.card}><Card.Content style={{ gap: 8, paddingVertical: 16 }}>
          <Text variant="titleMedium">{item.name}</Text>
          <Text style={screenStyles.muted}>{item.source.quantity} {item.source.unit} cho cả món · {item.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal</Text>
          <Button mode="text" icon="minus-circle-outline" style={{ alignSelf: "flex-start" }} disabled={isSubmitting} accessibilityLabel={`Bỏ nguyên liệu ${item.name}`}
            onPress={() => { setIngredients((current) => current.filter((_, i) => i !== index)); setValue("complete", false); }}>Bỏ nguyên liệu</Button>
        </Card.Content></Card>)}
        <Button mode="outlined" icon="plus" disabled={isSubmitting || ingredients.length >= 50} onPress={() => setChoosing(true)}>Thêm nguyên liệu</Button>
        <Text variant="bodySmall" style={screenStyles.muted}>{ingredients.length}/50 nguyên liệu</Text>
      </View>
      {preview && <>
        <SectionCard title="Phần bạn ăn" description="Ước tính từ các nguyên liệu đã thêm.">
          <Text variant="headlineSmall" style={{ color: appColors.primary, fontWeight: "700" }}>{preview.calories.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal</Text>
          <Text>Tổng cả món: {ingredients.reduce((sum, item) => sum + item.calories, 0).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kcal. Chia {values.success ? values.data.servings : ""} phần, bạn ăn {values.success ? values.data.eaten : ""} phần.</Text>
        </SectionCard>
        <NutritionCard nutrients={nutritionRows([preview])} subtitle="Ước tính cho phần bạn ăn" />
        <NutritionCoverage items={ingredients} />
      </>}
      <View style={{ gap: 8 }}>
        <Controller control={control} name="complete" render={({ field }) => <Checkbox.Item style={{ minHeight: 56, backgroundColor: appColors.soft, borderRadius: 16 }}
          labelVariant="bodyLarge" label="Đã thêm đủ nguyên liệu và lượng dùng" status={field.value ? "checked" : "unchecked"} onPress={() => field.onChange(!field.value)} disabled={isSubmitting} />} />
        {errors.complete && <HelperText type="error" accessibilityLiveRegion="polite">{errors.complete.message}</HelperText>}
        {errors.root && <HelperText type="error" accessibilityLiveRegion="polite">{errors.root.message}</HelperText>}
        <Button mode="contained" icon="check" loading={isSubmitting} disabled={isSubmitting} onPress={() => void handleSubmit(save)()}>Lưu phần đã ăn</Button>
      </View>
    </>}
  </AppScreen>;
}
