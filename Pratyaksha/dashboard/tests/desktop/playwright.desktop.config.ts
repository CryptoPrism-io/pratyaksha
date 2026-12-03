import { defineConfig } from "@playwright/test"

/**
 * The new desktop layout, against `vite preview --port 4192` of a `VITE_API_BASE_URL="" npm run build`.
 * Locally, start the preview yourself and use the installed Chrome. On CI the Playwright Docker image
 * brings its own Chromium, and the preview is started here.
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
    baseURL: "http://localhost:4192",
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1440, height: 900 },
    screenshot: "off",
  },
  webServer: process.env.CI
    ? { command: "npx vite preview --port 4192 --strictPort", cwd: "../..", url: "http://localhost:4192", timeout: 60_000 }
    : undefined,
})
