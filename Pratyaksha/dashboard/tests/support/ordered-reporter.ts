import path from "node:path"
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from "@playwright/test/reporter"

type Outcome = "passed" | "failed" | "flaky" | "skipped"

const MARK: Record<Outcome, string> = { passed: "ok  ", failed: "FAIL", flaky: "FLKY", skipped: "skip" }

function outcomeOf(test: TestCase): Outcome {
  const o = test.outcome()
  return o === "expected" ? "passed" : o === "unexpected" ? "failed" : o
}

/**
 * Tests finish in whatever order the workers reach them, so this reporter prints a failure the
 * moment it happens and the whole run once it ends, sorted by project, file and line. Two runs of
 * the same tests read the same whatever the worker count.
 */
export default class OrderedReporter implements Reporter {
  private root = ""
  private tests: TestCase[] = []
  private done = 0
  private failed = 0

  onBegin(config: FullConfig, suite: Suite) {
    this.root = config.rootDir
    this.tests = suite.allTests()
    console.log(`Running ${this.tests.length} tests with ${config.workers} workers`)
  }

  private name(test: TestCase) {
    const [, project, , ...titles] = test.titlePath()
    const file = path.relative(this.root, test.location.file)
    return `${project ? `[${project}] ` : ""}${file}:${test.location.line} › ${titles.join(" › ")}`
  }

  onTestEnd(test: TestCase, result: TestResult) {
    const last = result.retry === test.retries || result.status === "passed" || result.status === "skipped"
    if (result.status !== "passed" && result.status !== "skipped") {
      console.log(`\n${last ? "FAIL" : "retry"} ${this.name(test)}`)
      for (const error of result.errors) console.log(indent(error.stack ?? error.message ?? String(error.value)))
      for (const a of result.attachments) if (a.path) console.log(`    ${a.name}: ${path.relative(process.cwd(), a.path)}`)
    }
    if (!last) return
    this.done++
    if (outcomeOf(test) === "failed") this.failed++
    if (this.done % 25 === 0 || this.done === this.tests.length) console.log(`  ${this.done}/${this.tests.length} done, ${this.failed} failed`)
  }

  onEnd(result: FullResult) {
    const rows = this.tests
      .map((test) => ({ test, name: this.name(test), outcome: outcomeOf(test), ms: test.results.reduce((sum, r) => sum + r.duration, 0) }))
      .sort((a, b) => {
        const pa = a.test.titlePath()[1]
        const pb = b.test.titlePath()[1]
        return pa.localeCompare(pb) || a.test.location.file.localeCompare(b.test.location.file) || a.test.location.line - b.test.location.line || a.name.localeCompare(b.name)
      })
    console.log("\nResults in file order")
    for (const row of rows) console.log(`  ${MARK[row.outcome]} ${row.name} (${(row.ms / 1000).toFixed(1)}s)`)
    const count = (o: Outcome) => rows.filter((r) => r.outcome === o).length
    const failures = rows.filter((r) => r.outcome === "failed")
    if (failures.length > 0) {
      console.log("\nFailed")
      for (const row of failures) console.log(`  ${row.name}`)
    }
    console.log(
      `\n${count("passed")} passed, ${count("failed")} failed, ${count("flaky")} flaky, ${count("skipped")} skipped in ${(result.duration / 1000).toFixed(1)}s (${result.status})`,
    )
  }

  printsToStdio() {
    return true
  }
}

function indent(text: string) {
  return text
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n")
}
