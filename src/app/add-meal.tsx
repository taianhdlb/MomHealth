import { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { Text } from "react-native-paper";
import AppScreen, { AppButton as Button, AppSegments as SegmentedButtons, ScreenIntro, screenStyles } from "../components/AppScreen";
import FoodSearch from "../features/meals/FoodSearch";
import FoodPortionForm from "../features/meals/FoodPortionForm";
import { type Food } from "../features/meals/food-api";
import VietnamFoodSearch from "../features/meals/VietnamFoodSearch";

export default function AddMealScreen() {
  const [food, setFood] = useState<Food | null>(null);
  const [source, setSource] = useState("vietnam");
  return <AppScreen keyboard>
    <ScreenIntro eyebrow={food ? "KHẨU PHẦN" : "BỮA ĂN"} title={food ? "Khẩu phần đã dùng" : "Tìm món ăn"}
      description={food ? "Nhập lượng đã ăn để tính dinh dưỡng và lưu bữa ăn." : "Chọn nguồn dữ liệu, tìm thực phẩm rồi ghi lượng đã dùng."} />
    {food ? <FoodPortionForm food={food} onChangeFood={() => setFood(null)} /> : <>
      <Button mode="outlined" icon="bowl-mix" onPress={() => router.push("/compose-meal")}>Tạo món nhiều nguyên liệu</Button>
      <View style={{ gap: 12 }}>
        <Text variant="titleMedium" accessibilityRole="header">Nguồn thực phẩm</Text>
        <SegmentedButtons value={source} onValueChange={setSource} buttons={[
          { value: "vietnam", label: "Dữ liệu Việt", style: screenStyles.control },
          { value: "off", label: "Đóng gói (OFF)", style: screenStyles.control },
        ]} />
        <Text variant="bodySmall" style={screenStyles.muted}>{source === "vietnam" ? "Thực phẩm Việt và công thức tham khảo." : "Sản phẩm đóng gói · Open Food Facts."}</Text>
      </View>
      {source === "vietnam" ? <VietnamFoodSearch onSelect={setFood} /> : <FoodSearch onSelect={setFood} />}
    </>}
  </AppScreen>;
}
