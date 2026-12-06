import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";
import { HelperText, RadioButton, Text, TextInput } from "react-native-paper";
import { z } from "zod";
import AppScreen, { AppButton as Button, appColors, ScreenIntro, SectionCard, screenStyles, StateCard } from "../components/AppScreen";
import { getProfile, saveProfile, profileFormSchema, type Profile } from "../features/profile/profile-storage";
import { useFocusedLoad } from "../features/use-focused-load";

function ProfileForm({ profile }: { profile: Profile }) {
  const lock = useRef(false);
  const { control, handleSubmit, reset, setError, formState: { errors, isSubmitting, isSubmitSuccessful, isDirty } } = useForm<z.input<typeof profileFormSchema>, unknown, z.output<typeof profileFormSchema>>({
    resolver: zodResolver(profileFormSchema), defaultValues: { ...profile, calorieTarget: profile.calorieTarget?.toString() ?? "", sodiumLimit: profile.sodiumLimit?.toString() ?? "" },
  });
  async function submit(values: Profile) {
    if (lock.current) return;
    lock.current = true;
    try { await saveProfile(values); reset({ ...values, calorieTarget: values.calorieTarget?.toString() ?? "", sodiumLimit: values.sodiumLimit?.toString() ?? "" }, { keepIsSubmitted: true }); }
    catch { setError("root", { message: "Chưa lưu được hồ sơ. Nội dung vẫn còn để thử lại." }); }
    finally { lock.current = false; }
  }
  function field(name: "name" | "calorieTarget" | "sodiumLimit" | "careNote", label: string) {
    return <Controller control={control} name={name} render={({ field: { ref, value, onChange, onBlur } }) => <View style={{ gap: 6 }}>
      <Text variant="bodyLarge">{label}</Text>
      <TextInput ref={ref} style={screenStyles.input} mode="outlined" accessibilityLabel={label} value={value} onChangeText={onChange} onBlur={onBlur} disabled={isSubmitting}
        multiline={name === "careNote"} keyboardType={name === "calorieTarget" || name === "sodiumLimit" ? "decimal-pad" : "default"} error={!!errors[name]} />
      {errors[name] && <HelperText type="error" accessibilityLiveRegion="polite">{errors[name]?.message}</HelperText>}
    </View>} />;
  }
  return <View style={{ gap: 20 }}>
    <SectionCard title="Thông tin của bạn">
      {field("name", "Tên gọi (tùy chọn)")}
    </SectionCard>
    <SectionCard title="Mục tiêu mỗi ngày" description="Mục tiêu tùy chọn, theo hướng dẫn của chuyên gia sức khỏe. Để trống nếu chưa có mục tiêu.">
      {field("calorieTarget", "Mục tiêu calories mỗi ngày (kcal)")}
      {field("sodiumLimit", "Giới hạn natri mỗi ngày (mg)")}
      {field("careNote", "Ghi chú từ chuyên gia (tùy chọn)")}
    </SectionCard>
    <SectionCard title="Ưu tiên dinh dưỡng">
      <Controller control={control} name="priority" render={({ field }) => <RadioButton.Group value={field.value} onValueChange={field.onChange}>
        <RadioButton.Item style={{ minHeight: 56 }} labelVariant="bodyLarge" value="balanced" label="Ăn đa dạng" disabled={isSubmitting} />
        <RadioButton.Item style={{ minHeight: 56 }} labelVariant="bodyLarge" value="salt" label="Muối và natri" disabled={isSubmitting} />
        <RadioButton.Item style={{ minHeight: 56 }} labelVariant="bodyLarge" value="fiber" label="Thực phẩm giàu chất xơ" disabled={isSubmitting} />
      </RadioButton.Group>} />
    </SectionCard>
    {errors.root && <HelperText type="error" accessibilityLiveRegion="polite">{errors.root.message}</HelperText>}
    {isSubmitSuccessful && !isDirty && !errors.root && <View style={{ padding: 16, backgroundColor: appColors.soft, borderRadius: 14 }}>
      <Text accessibilityLiveRegion="polite" style={{ color: appColors.primary }}>Đã lưu hồ sơ.</Text>
    </View>}
    <Button mode="contained" icon="check" loading={isSubmitting} disabled={isSubmitting} onPress={() => void handleSubmit(submit)()}>Lưu hồ sơ và mục tiêu</Button>
  </View>;
}

export default function ProfileScreen() {
  const { data, loading, error, retry } = useFocusedLoad(getProfile);
  return <AppScreen keyboard navigation>
    <ScreenIntro eyebrow="CÁ NHÂN" title="Hồ sơ và mục tiêu" description="Thông tin bạn chọn để theo dõi dinh dưỡng phù hợp với nhu cầu của mình." />
    {loading ? <StateCard loading title="Đang đọc hồ sơ" /> : error ? <StateCard title="Chưa đọc được hồ sơ" description="Hãy tải lại để xem và chỉnh sửa thông tin của bạn."
      icon="cloud-alert-outline" actionLabel="Thử lại" onAction={retry} /> : data && <ProfileForm profile={data} />}
  </AppScreen>;
}
