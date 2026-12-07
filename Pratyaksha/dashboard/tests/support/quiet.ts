import { test as base, expect, type Browser } from "@playwright/test"

/**
 * Chrome flags for every suite.
 * - Nothing the browser plays reaches the speakers.
 * - No name but localhost resolves: the page's analytics scripts fail at once instead of holding up
 *   its load event while a far-off host answers, and a test run sends no visits to the live analytics.
 * - The installed Chrome does not wake Google's updater. The updater outlives the browser and keeps
 *   its output pipes open, and Playwright waits on those pipes: a run then sits for minutes after
 *   its last test before it exits.
 */
export const QUIET_ARGS = ["--mute-audio", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost", "--disable-updater-scheduler"]

const LOCAL = /^(https?|wss?):\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/

/**
 * Runs in every page before the app: speech and media playback become no-ops that count their
 * calls, so a test run is silent and a test can still tell that the app tried to speak or play.
 */
export function silence() {
  const w = window as unknown as { __quiet: { spoken: number; played: number } }
  w.__quiet = { spoken: 0, played: 0 }
  if ("speechSynthesis" in window) {
    Object.defineProperty(window.speechSynthesis, "speak", { configurable: true, value: () => void w.__quiet.spoken++ })
  }
  HTMLMediaElement.prototype.play = function () {
    w.__quiet.played++
    return Promise.resolve()
  }
}

/**
 * The suites' `test`: every browser context, including ones a test opens itself with
 * `browser.newContext()`, gets the `silence` script. Engines that do not take Chrome's flags
 * (WebKit and Firefox on CI) have their calls to other hosts refused here instead.
 */
export const test = base.extend<object, { browser: Browser }>({
  browser: [
    async ({ browser }, use) => {
      const newContext = browser.newContext.bind(browser)
      browser.newContext = async (options) => {
        const context = await newContext(options)
        await context.addInitScript(silence)
        if (browser.browserType().name() !== "chromium") {
          await context.route(
            (url) => /^(https?|wss?):$/.test(url.protocol) && !LOCAL.test(url.href),
            (route) => route.abort(),
          )
        }
        return context
      }
      await use(browser)
      browser.newContext = newContext
    },
    { scope: "worker" },
  ],
})

export { expect }
