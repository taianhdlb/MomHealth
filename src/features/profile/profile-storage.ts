import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";

export const profileSchema = z.object({
  name: z.string().trim().max(60),
  calorieTarget: z.number().finite().positive().max(10000).nullable(),
  sodiumLimit: z.number().finite().positive().max(10000).nullable(),
  priority: z.enum(["balanced", "salt", "fiber"]),
  careNote: z.string().trim().max(500),
});
export type Profile = z.infer<typeof profileSchema>;
export const emptyProfile: Profile = { name: "", calorieTarget: null, sodiumLimit: null, priority: "balanced", careNote: "" };
const key = "momhealth.profile.v1";
export async function getProfile(): Promise<Profile> {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? emptyProfile : profileSchema.parse(JSON.parse(raw));
}
let pending: Promise<unknown> = Promise.resolve();
export function saveProfile(profile: Profile) {
  const valid = profileSchema.parse(profile);
  const operation = pending.then(async () => {
    await getProfile(); // Không ghi đè dữ liệu lỗi một cách âm thầm.
    await AsyncStorage.setItem(key, JSON.stringify(valid));
  });
  pending = operation.catch(() => undefined);
  return operation;
}
export function restoreProfileIfMissing(profile: Profile) {
  const valid = profileSchema.parse(profile);
  const operation = pending.then(async () => {
    if (await AsyncStorage.getItem(key) !== null) return false;
    await AsyncStorage.setItem(key, JSON.stringify(valid));
    return true;
  });
  pending = operation.catch(() => undefined);
  return operation;
}
const optionalNumber = z.string().trim().transform(value => value === "" ? null : Number(value.replace(",", ".")))
  .pipe(z.number().finite("Nhập số hợp lệ.").positive("Phải lớn hơn 0.").max(10000, "Kiểm tra lại số đã nhập.").nullable());
export const profileFormSchema = profileSchema.extend({ calorieTarget: optionalNumber, sodiumLimit: optionalNumber });
