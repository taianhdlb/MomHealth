import { expect, test, type Page } from "@playwright/test";

test("Router đọc query tiếng Việt và chuỗi phần trăm không hợp lệ sau cập nhật thư viện", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/health-connect?name=M%E1%BA%B9&tag=a&tag=b&malformed=%C0%AF%ZZ");
  await expect(page.getByRole("button", { name: "FHIR", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "FHIR", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "URL API FHIR (HTTPS)", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

const endpoint = "https://health-fixture.example.test/fhir";
const loinc = (code: string) => ({ coding: [{ system: "http://loinc.org", code }] });
const observation = (id: string, code: string, value: number, unit: string) => ({
  resourceType: "Observation", id, status: "final", code: loinc(code), subject: { reference: "Patient/me-01" },
  effectiveDateTime: new Date(Date.now() - 3600000).toISOString(), valueQuantity: { value, code: unit },
});
async function fillFhir(page: Page) {
  await page.getByRole("button", { name: "FHIR", exact: true }).click();
  await page.getByRole("textbox", { name: "Tên tài khoản / nguồn", exact: true }).fill("Hồ sơ kiểm thử");
  await page.getByRole("textbox", { name: "URL API FHIR (HTTPS)", exact: true }).fill(endpoint);
  await page.getByRole("textbox", { name: "Mã Patient FHIR", exact: true }).fill("me-01");
  await page.getByRole("textbox", { name: "Access token", exact: true }).fill("test-session-token");
  await page.getByRole("checkbox", { name: "Đồng ý kết nối dữ liệu sức khỏe", exact: true }).click();
}

test("FHIR đồng bộ thật qua HTTP giả lập: giữ đơn vị, chống trùng, xem nhật ký và ngắt kết nối", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  let calls = 0;
  const measuredAt = new Date(Date.now() - 3600000).toISOString();
  await page.route(`${endpoint}/**`, async route => {
    calls++;
    const url = new URL(route.request().url());
    expect(url.searchParams.get("patient")).toBe("me-01");
    expect(route.request().headers().authorization).toBe("Bearer test-session-token");
    const pressure = { ...observation("pressure", "85354-9", 0, "mm[Hg]"), valueQuantity: undefined, component: [
      { code: loinc("8480-6"), valueQuantity: { value: 120, code: "mm[Hg]" } },
      { code: loinc("8462-4"), valueQuantity: { value: 80, code: "mm[Hg]" } },
    ] };
    await route.fulfill({ contentType: "application/fhir+json", body: JSON.stringify({ resourceType: "Bundle", type: "searchset", entry: [pressure,
      observation("glucose", "2339-0", 112, "mg/dL"), observation("weight", "29463-7", 62500, "g"), observation("oxygen", "59408-5", 98, "%"),
    ].map(resource => ({ resource: { ...resource, effectiveDateTime: measuredAt } })) }) });
  });
  await page.goto("/health-connect");
  await fillFhir(page);
  await page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true }).click();
  await expect(page.getByText(/Thêm 4 · cập nhật 0/)).toBeVisible();
  await page.getByRole("button", { name: "Đồng bộ ngay", exact: true }).click();
  await expect(page.getByText(/Thêm 0 · cập nhật 0/)).toBeVisible();
  expect(calls).toBe(2);
  const raw = await page.evaluate(() => localStorage.getItem("momhealth.health.v1"));
  expect(JSON.parse(raw!).length).toBe(4);
  expect(raw).not.toContain("test-session-token");
  await page.getByRole("button", { name: "Xem nhật ký sức khỏe", exact: true }).click();
  await expect(page.getByText("120 / 80 mmHg", { exact: true })).toBeVisible();
  await expect(page.getByText("112 mg/dL", { exact: true })).toBeVisible();
  await expect(page.getByText("62,5 kg", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kết nối dữ liệu sức khỏe", exact: true }).click();
  await page.setViewportSize({ width: 320, height: 760 });
  await page.getByRole("button", { name: "Ngắt kết nối", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Xác nhận ngắt kết nối" });
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await page.keyboard.press("Tab");
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await dialog.getByRole("button", { name: "Giữ kết nối", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Đồng bộ ngay", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ngắt kết nối", exact: true }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Ngắt kết nối", exact: true }).click();
  await dialog.getByRole("button", { name: "Ngắt kết nối", exact: true }).click();
  const disconnectNotice = page.getByText(/Đã ngắt kết nối và xóa token/).filter({ visible: true });
  await expect(disconnectNotice).toHaveCount(1);
  await expect(disconnectNotice).toBeVisible();
  await expect(page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("momhealth.health.v1")!).length)).toBe(4);
  expect(errors).toEqual([]);
});

test("biểu mẫu từ chối HTTP và thiếu đồng ý, token được che", async ({ page }) => {
  await page.goto("/health-connect");
  await fillFhir(page);
  await page.getByRole("textbox", { name: "URL API FHIR (HTTPS)", exact: true }).fill("http://health-fixture.example.test/fhir");
  await page.getByRole("checkbox", { name: "Đồng ý kết nối dữ liệu sức khỏe", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Access token", exact: true })).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true }).click();
  await expect(page.getByText(/Nhập URL API FHIR dùng HTTPS/)).toBeVisible();
  await expect(page.getByText("Cần đồng ý trước khi kết nối.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("momhealth.health.v1"))).toBeNull();
});

test("token hết hạn báo đúng lỗi, cập nhật token để thử lại; web tải lại không giữ token", async ({ page }) => {
  let status = 401;
  await page.route(`${endpoint}/**`, route => route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ resourceType: "Bundle", type: "searchset", entry: [] }) }));
  await page.goto("/health-connect");
  await fillFhir(page);
  await page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true }).click();
  await expect(page.getByText(/Token đã hết hạn hoặc không hợp lệ/)).toBeVisible();
  await expect(page.getByText(/Đã cấu hình · chưa đồng bộ thành công/)).toBeVisible();
  status = 200;
  await page.getByRole("button", { name: "Cập nhật token", exact: true }).click();
  await page.getByRole("textbox", { name: "Access token", exact: true }).fill("renewed-test-token");
  await page.getByRole("checkbox", { name: "Đồng ý kết nối dữ liệu sức khỏe", exact: true }).click();
  await page.getByRole("button", { name: "Lưu kết nối mới", exact: true }).click();
  await expect(page.getByText(/Kết nối thành công. Nguồn chưa có chỉ số/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Access token", exact: true })).toHaveValue("");
});

test("Google Health v4 hiển thị số bước 0, nhịp tim, giấc ngủ và cảnh báo thiếu quyền", async ({ page }) => {
  const today = new Date();
  const date = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
  await page.route("https://health.googleapis.com/**", async route => {
    const url = route.request().url();
    if (url.includes("/steps/")) await route.fulfill({ contentType: "application/json", body: JSON.stringify({ rollupDataPoints: [
      { civilStartTime: { date }, civilEndTime: { date }, steps: { countSum: "0" } },
    ] }) });
    else if (url.includes("/daily-resting-heart-rate/")) await route.fulfill({ contentType: "application/json", body: JSON.stringify({ dataPoints: [
      { name: "users/me/dataTypes/daily-resting-heart-rate/dataPoints/heart", dailyRestingHeartRate: { date, beatsPerMinute: "64" } },
    ] }) });
    else if (url.includes("/weight/")) await route.fulfill({ status: 403, contentType: "application/json", body: "{}" });
    else await route.fulfill({ contentType: "application/json", body: JSON.stringify({ dataPoints: [
      { name: "users/me/dataTypes/sleep/dataPoints/sleep", sleep: { interval: { startTime: new Date(Date.now() - 9 * 3600000).toISOString(), endTime: new Date(Date.now() - 3600000).toISOString() }, summary: { minutesAsleep: "420" } } },
    ] }) });
  });
  await page.goto("/health-connect");
  await page.getByRole("textbox", { name: "Tên tài khoản / nguồn", exact: true }).fill("Google kiểm thử");
  await page.getByRole("textbox", { name: "Access token", exact: true }).fill("google-test-token");
  await page.getByRole("checkbox", { name: "Đồng ý kết nối dữ liệu sức khỏe", exact: true }).click();
  await page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true }).click();
  await expect(page.getByText(/Thêm 3 · cập nhật 0/)).toBeVisible();
  await expect(page.getByText(/Cân nặng: Nguồn chưa cấp đủ quyền đọc/)).toBeVisible();
  await page.getByRole("button", { name: "Xem nhật ký sức khỏe", exact: true }).click();
  await expect(page.getByText("0 bước", { exact: true })).toBeVisible();
  await expect(page.getByText("64 bpm", { exact: true })).toBeVisible();
  await expect(page.getByText("7 giờ 0 phút", { exact: true })).toBeVisible();
});

test("tự đồng bộ khi trở lại ứng dụng sau 15 phút và cập nhật trang chủ không tải lại", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  let calls = 0, grams = 64000;
  const measuredAt = new Date(Date.now() - 3600000).toISOString();
  await page.route(`${endpoint}/**`, route => {
    calls++;
    return route.fulfill({ contentType: "application/fhir+json", body: JSON.stringify({ resourceType: "Bundle", type: "searchset", entry: [
      { resource: { ...observation("automatic-weight", "29463-7", grams, "g"), effectiveDateTime: measuredAt } },
    ] }) });
  });
  await page.goto("/");
  await expect(page.getByText("Chưa đặt mục tiêu calories", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kết nối sức khỏe", exact: true }).click();
  await fillFhir(page);
  await page.getByRole("button", { name: "Kết nối và đồng bộ", exact: true }).click();
  await expect(page.getByText(/Thêm 1 · cập nhật 0/)).toBeVisible();
  await page.getByRole("link", { name: /back/ }).click();
  await expect(page.getByText("64 kg", { exact: true })).toBeVisible();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(calls).toBe(1);
  grams = 65000;
  await page.clock.setFixedTime(new Date(Date.now() + 16 * 60 * 1000));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => calls).toBe(2);
  await expect(page.getByText("65 kg", { exact: true })).toBeVisible();
  const raw = await page.evaluate(() => localStorage.getItem("momhealth.health.v1"));
  const records = JSON.parse(raw!);
  expect(records).toHaveLength(1);
  expect(records[0].entry.value).toBe(65);
  expect(raw).not.toContain("test-session-token");
  expect(errors).toEqual([]);
});

for (const path of ["/", "/add-meal", "/compose-meal", "/profile", "/health-log", "/health-connect", "/reports", "/meal-history", "/data-sources"]) {
  test(`không tràn ngang ở 320px: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByText("Build Error", { exact: true })).toHaveCount(0);
    const overflow = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("#root *")).filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.left >= 0 && rect.right > window.innerWidth + 2 && getComputedStyle(element).position !== "absolute";
    }).map(element => element.textContent?.slice(0, 60)));
    expect(overflow, path).toEqual([]);
    if (path === "/") await page.screenshot({ path: "test-results/dashboard-mobile.png", fullPage: true });
    if (path === "/health-connect") await page.screenshot({ path: "test-results/health-connect-mobile.png", fullPage: true });
  });
}
