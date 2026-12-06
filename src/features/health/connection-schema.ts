import { z } from "zod";

export const providerLabels = { "google-health": "Google Health · Fitbit", fhir: "Hồ sơ y tế FHIR" } as const;
export const connectionSchema = z.object({
  provider: z.enum(["google-health", "fhir"]),
  account: z.string().trim().min(1, "Nhập tên tài khoản để phân biệt dữ liệu.").max(80),
  endpoint: z.string().trim().max(2000),
  patientId: z.string().trim().max(64),
  token: z.string().trim().min(1, "Nhập access token được nguồn dữ liệu cấp.").max(8192).regex(/^[^\s]+$/, "Token không được chứa khoảng trắng."),
  autoSync: z.boolean(),
  consent: z.boolean().refine(value => value, "Cần đồng ý trước khi kết nối."),
}).superRefine((value, ctx) => {
  if (value.provider !== "fhir") return;
  try {
    const url = new URL(value.endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error();
  } catch { ctx.addIssue({ code: "custom", path: ["endpoint"], message: "Nhập URL API FHIR dùng HTTPS, không chứa tài khoản, query hoặc fragment." }); }
  if (!/^[A-Za-z0-9\-.]{1,64}$/.test(value.patientId)) ctx.addIssue({ code: "custom", path: ["patientId"], message: "Nhập mã Patient FHIR hợp lệ (chữ, số, dấu - hoặc .)." });
});
export type HealthConnection = z.infer<typeof connectionSchema>;
export function accountKey(connection: HealthConnection) {
  return connection.provider === "fhir" ? `fhir:${connection.endpoint.replace(/\/+$/, "")}:Patient/${connection.patientId}` : `google-health:${connection.account}`;
}
