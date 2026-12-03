import { defineConfig, devices } from "@playwright/test"

/**
 * Runs against `vite preview --port 4191` of a `VITE_API_BASE_URL="" npm run build`.
 * Locally, start the preview yourself and use the installed Chrome. On CI the Playwright
 * Docker image brings its own Chromium, and the preview is started here.
 */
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
    channel: process.env.CI ? undefined : "chrome",
    ...devices["iPhone 14"],
    defaultBrowserType: "chromium",
    screenshot: "off",
  },
  webServer: process.env.CI
    ? { command: "npx vite preview --port 4191 --strictPort", cwd: "../..", url: "http://localhost:4191", timeout: 60_000 }
    : undefined,
})
