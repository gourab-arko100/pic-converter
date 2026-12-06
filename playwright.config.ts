import { defineConfig, devices } from "@playwright/test";
const matrix = process.env.PIC_TEST_MATRIX === "1";
const smoke = { testMatch: "**/compat.spec.ts" };
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45000,
  workers: matrix ? 2 : 1,
  use: { baseURL: "http://localhost:3134" },
  projects: matrix
    ? [
        { name: "Chrome", ...smoke, use: { channel: "chrome" } },
        { name: "Edge", ...smoke, use: { channel: "msedge" } },
        { name: "Chromium", ...smoke, use: { browserName: "chromium" } },
        { name: "Firefox", ...smoke, use: { browserName: "firefox" } },
        { name: "WebKit", ...smoke, use: { browserName: "webkit" } },
        {
          name: "Android layout",
          ...smoke,
          use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" },
        },
        {
          name: "iPhone layout",
          ...smoke,
          use: { ...devices["iPhone 13"], defaultBrowserType: "webkit" },
        },
      ]
    : [
        {
          name: "Desktop",
          use: { channel: process.env.PIC_TEST_BROWSER || undefined },
        },
      ],
  webServer: {
    command: "npm run start -- --port 3134",
    url: "http://localhost:3134",
    timeout: 60000,
  },
});
