import { defineConfig, devices } from "@playwright/test"
import { CHROME, EVIDENCE, WORKERS, preview, reporters } from "../support/suite"

/**
 * The phone suite, against the production build in `dist/` (`VITE_API_BASE_URL="" npm run build`).
 * It serves that build on port 4191 for the run, or uses a preview already listening there.
 * Every test has its own browser context, so files and tests run side by side.
 */
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  fullyParallel: true,
  workers: WORKERS,
  retries: 0,
  timeout: 45_000,
  reporter: reporters("../support/ordered-reporter.ts", "results.json"),
  outputDir: "./results",
  use: {
    baseURL: "http://localhost:4191",
    ...devices["iPhone 14"],
    defaultBrowserType: "chromium",
    ...CHROME,
    ...EVIDENCE,
  },
  webServer: preview(4191, "../.."),
})
