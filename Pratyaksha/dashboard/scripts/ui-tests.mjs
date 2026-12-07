#!/usr/bin/env node
/**
 * Runs the browser test suites one after another, in a fixed order, against the build in dist/.
 *
 *   node scripts/ui-tests.mjs quick            the short set (tests tagged @quick)
 *   node scripts/ui-tests.mjs full             every suite; the check before a deploy
 *   node scripts/ui-tests.mjs full --workers 2 (or JOBS=2) to change the worker count
 *
 * It builds nothing. Every suite runs even when an earlier one failed, and the exit code is
 * non-zero when any suite failed. See docs/ui-tests.md.
 */
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, rmSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

const CLASSIC = { name: "classic", args: ["--project=unit", "--project=desktop-chrome", "--project=mobile-iphone-14"], json: "test-results/results.json" }
const PHONE = { name: "phone", args: ["-c", "tests/thumb/playwright.thumb.config.ts"], json: "tests/thumb/results.json" }
const DESKTOP = { name: "desktop", args: ["-c", "tests/desktop/playwright.desktop.config.ts"], json: "tests/desktop/results.json" }
const QUICK = ["--grep", "@quick"]

const SETS = {
  full: [CLASSIC, PHONE, DESKTOP],
  quick: [
    { ...PHONE, args: [...PHONE.args, ...QUICK] },
    { ...DESKTOP, args: [...DESKTOP.args, ...QUICK] },
  ],
}

const [set, ...rest] = process.argv.slice(2)
const suites = SETS[set]
if (!suites) {
  console.error("Usage: node scripts/ui-tests.mjs <quick|full> [--workers N]")
  process.exit(2)
}

const flag = rest.findIndex((a) => a === "--workers" || a.startsWith("--workers="))
const workers = flag === -1 ? process.env.JOBS : rest[flag].includes("=") ? rest[flag].split("=")[1] : rest[flag + 1]
if (workers !== undefined && !(Number(workers) >= 1)) {
  console.error(`The worker count must be a number of at least 1, not "${workers}".`)
  process.exit(2)
}

if (!existsSync(path.join(root, "dist/index.html"))) {
  console.error('There is no build in dist/. Build first: VITE_API_BASE_URL="" npm run build')
  process.exit(2)
}

const playwright = path.join(root, "node_modules/.bin/playwright")
const started = Date.now()
const rows = []

for (const suite of suites) {
  console.log(`\n=== ${suite.name} ===`)
  rmSync(path.join(root, suite.json), { force: true })
  const from = Date.now()
  const args = ["test", ...suite.args, ...(workers ? [`--workers=${workers}`] : [])]
  const run = spawnSync(playwright, args, { cwd: root, stdio: "inherit", env: process.env })
  const seconds = (Date.now() - from) / 1000
  let stats = null
  try {
    stats = JSON.parse(readFileSync(path.join(root, suite.json), "utf8")).stats
  } catch {
    // The suite stopped before it could write its report; the exit code below says it failed.
  }
  rows.push({ name: suite.name, code: run.status ?? 1, seconds, stats })
}

const total = (key) => rows.reduce((sum, r) => sum + (r.stats?.[key] ?? 0), 0)
const line = (name, passed, failed, flaky, skipped, time, result) =>
  `${name.padEnd(9)}${String(passed).padStart(7)}${String(failed).padStart(7)}${String(flaky).padStart(6)}${String(skipped).padStart(8)}${String(time).padStart(9)}  ${result}`

console.log(`\n=== ${set} run ===`)
console.log(line("suite", "passed", "failed", "flaky", "skipped", "time", "result"))
for (const r of rows) {
  const s = r.stats
  console.log(line(r.name, s?.expected ?? "?", s?.unexpected ?? "?", s?.flaky ?? "?", s?.skipped ?? "?", `${r.seconds.toFixed(0)}s`, r.code === 0 ? "pass" : `FAIL (exit ${r.code})`))
}
const failedSuites = rows.filter((r) => r.code !== 0)
console.log(line("total", total("expected"), total("unexpected"), total("flaky"), total("skipped"), `${((Date.now() - started) / 1000).toFixed(0)}s`, failedSuites.length === 0 ? "pass" : "FAIL"))
process.exit(failedSuites.length === 0 ? 0 : 1)
