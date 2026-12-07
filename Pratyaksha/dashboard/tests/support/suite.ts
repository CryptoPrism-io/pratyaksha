import type { ReporterDescription } from "@playwright/test"
import { QUIET_ARGS } from "./quiet"

/** Workers for a run: `JOBS=N` or `--workers N`; otherwise 4 on a laptop and 2 on CI's runner. */
export const WORKERS = Number(process.env.JOBS) || (process.env.CI ? 2 : 4)

/** Locally the suites drive the installed Chrome; on CI the Playwright image brings its own Chromium. */
export const CHROME = {
  channel: process.env.CI ? undefined : "chrome",
  launchOptions: { args: QUIET_ARGS },
}

/** What a failed test leaves behind: a screenshot everywhere, and on CI a trace as well. */
export const EVIDENCE = {
  screenshot: "only-on-failure",
  trace: process.env.CI ? "retain-on-failure" : "off",
} as const

/**
 * Serves the production build in `dist/` on `port` for one run, or reuses a preview already
 * listening there. `cwd` is the path from the config file to `Pratyaksha/dashboard`.
 */
export function preview(port: number, cwd: string) {
  return {
    command: `npx vite preview --port ${port} --strictPort`,
    cwd,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 60_000,
  }
}

/** Results in file order once the run ends, plus the JSON the full run reads its counts from. */
export function reporters(reporterPath: string, jsonFile: string): ReporterDescription[] {
  return [[reporterPath], ["json", { outputFile: jsonFile }]]
}
