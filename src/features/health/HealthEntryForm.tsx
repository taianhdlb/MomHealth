import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Keyboard, View } from "react-native";
import { HelperText, RadioButton, Text, TextInput } from "react-native-paper";
import { AppButton as Button } from "../../components/AppScreen";
import { z } from "zod";
import { glucoseContexts, healthEntrySchema, type HealthEntry } from "./health-schema";
import { saveHealth } from "./health-storage";

import { pressureForm, glucoseForm } from "./health-form-schema";

export default function HealthEntryForm({ kind, onSaved, onSavingChange }: { kind: "pressure" | "glucose"; onSaved: () => void; onSavingChange?: (busy: boolean) => void }) {
  const lock = useRef(false);
  // Một bộ field chung; schema kiểm tra riêng cho từng loại chỉ số.
  const schema = z.object({ systolic: z.string(), diastolic: z.string(), pulse: z.string(), value: z.string(),
    unit: z.enum(["mmol/L", "mg/dL"]), context: z.enum(["fasting", "before", "after", "other"]), notes: z.string(),
  }).superRefine((values, ctx) => {
    const result = (kind === "pressure" ? pressureForm : glucoseForm).safeParse(values);
    if (!result.success) result.error.issues.forEach((issue) => ctx.addIssue({ code: "custom", path: issue.path, message: issue.message }));
  });
  const { control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema), defaultValues: { systolic: "", diastolic: "", pulse: "", value: "", unit: "mmol/L", context: "other", notes: "" },
  });
  const fields = kind === "pressure" ? [
    { name: "systolic", label: "Tâm thu (mmHg)" }, { name: "diastolic", label: "Tâm trương (mmHg)" }, { name: "pulse", label: "Nhịp tim (bpm, tùy chọn)" },
  ] as const : [{ name: "value", label: "Chỉ số đường huyết" }] as const;
  async function submit(values: z.infer<typeof schema>) {
    if (lock.current) return;
    lock.current = true;
    onSavingChange?.(true);
    Keyboard.dismiss();
    try {
      let entry: HealthEntry;
      if (kind === "pressure") {
        const data = pressureForm.parse(values);
        entry = { ...data, kind, pulse: data.pulse === "" ? undefined : data.pulse };
      } else entry = { ...glucoseForm.parse(values), kind };
      await saveHealth(healthEntrySchema.parse(entry));
    } catch { setError("root", { message: "Chưa lưu được chỉ số. Nội dung vẫn còn để thử lại." }); lock.current = false; onSavingChange?.(false); return; }
    reset(); lock.current = false; onSavingChange?.(false); onSaved();
  }
  return <View style={{ gap: 12 }}>
    <Text>Thời gian ghi nhận: khi lưu.</Text>
    {kind === "glucose" && <>
      <Text variant="titleMedium">Đơn vị đo</Text>
      <Controller control={control} name="unit" render={({ field }) => <RadioButton.Group value={field.value} onValueChange={field.onChange}>
        <RadioButton.Item label="mmol/L" value="mmol/L" disabled={isSubmitting} /><RadioButton.Item label="mg/dL" value="mg/dL" disabled={isSubmitting} />
      </RadioButton.Group>} />
      <Text variant="titleMedium">Hoàn cảnh đo</Text>
      <Controller control={control} name="context" render={({ field }) => <RadioButton.Group value={field.value} onValueChange={field.onChange}>
        {Object.entries(glucoseContexts).map(([value, label]) => <RadioButton.Item key={value} label={label} value={value} disabled={isSubmitting} />)}
      </RadioButton.Group>} />
    </>}
    {[...fields, { name: "notes", label: "Ghi chú (không bắt buộc)" } as const].map(({ name, label }) => <Controller key={name} control={control} name={name} render={({ field: { ref, value, onChange, onBlur } }) => <View>
      <TextInput ref={ref} style={{ fontSize: 18 }} mode="outlined" label={label} accessibilityLabel={label} value={value} onChangeText={onChange} onBlur={onBlur}
        keyboardType={name === "notes" ? "default" : kind === "pressure" ? "number-pad" : "decimal-pad"} multiline={name === "notes"} disabled={isSubmitting} error={!!errors[name]} />
      {errors[name] && <HelperText type="error">{errors[name]?.message}</HelperText>}
    </View>} />)}
    {errors.root && <HelperText type="error" accessibilityLiveRegion="polite">{errors.root.message}</HelperText>}
    <Button mode="contained" loading={isSubmitting} disabled={isSubmitting} onPress={() => void handleSubmit(submit)()}>Lưu chỉ số</Button>
  </View>;
}

