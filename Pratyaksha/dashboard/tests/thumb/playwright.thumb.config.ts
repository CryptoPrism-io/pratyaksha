import { defineConfig, devices } from "@playwright/test"

/** Runs against `vite preview --port 4191` of a `VITE_API_BASE_URL="" npm run build`. */
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  fullyParallel: true,
  workers: 3,
  retries: 0,
  timeout: 45_000,
  reporter: [["list"], ["json", { outputFile: "results.json" }]],
  outputDir: "./results",
  use: {
    baseURL: "http://localhost:4191",
    channel: "chrome",
    ...devices["iPhone 14"],
    defaultBrowserType: "chromium",
    screenshot: "off",
  },
})
