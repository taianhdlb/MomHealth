import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e", timeout: 60000, workers: 1,
  use: { baseURL: "http://127.0.0.1:8089", channel: "msedge", headless: true,
    viewport: { width: 390, height: 844 }, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh",
    screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: { command: "npm run build:web && npx expo serve --port 8089", url: "http://127.0.0.1:8089", reuseExistingServer: false, timeout: 120000 },
});
