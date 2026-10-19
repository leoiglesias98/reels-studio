import { defineConfig } from "@playwright/test";
export default defineConfig({
  reporter: [
    ["list"],
    ["json", { outputFile: "work/qa/playwright-results.json" }],
  ],
  testDir: "./tests/e2e",
  use: {
    baseURL: "http://127.0.0.1:1420",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:1420",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath: process.env.REELS_CHROMIUM_PATH },
      },
    },
  ],
});
