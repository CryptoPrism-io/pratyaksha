import type { Page } from "@playwright/test"

/** How long the page must go without a change before it counts as still. */
const STILL_MS = 100

/**
 * Resolves once the page has stopped moving: fonts are in, no animation with an end is still
 * running, and nothing in the document has changed for a moment. Loaders that spin for ever do
 * not count as movement.
 */
export async function still(page: Page) {
  await page.evaluate(async (stillMs) => {
    await document.fonts.ready
    const ending = () =>
      document.getAnimations().filter((a) => a.playState === "running" && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)))
    await new Promise<void>((resolve) => {
      let timer = 0
      const arm = () => {
        window.clearTimeout(timer)
        timer = window.setTimeout(check, stillMs)
      }
      const observer = new MutationObserver(arm)
      const check = async () => {
        const running = ending()
        if (running.length > 0) {
          await Promise.allSettled(running.map((a) => a.finished))
          arm()
          return
        }
        observer.disconnect()
        resolve()
      }
      observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true })
      arm()
    })
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  }, STILL_MS)
}

/** The app has drawn its page, finished loading what it shows, and stopped moving. */
export async function settle(page: Page) {
  await page.waitForLoadState("load")
  await page.waitForFunction(() => !!document.querySelector("#root > *") && !document.querySelector("[aria-busy=true]"))
  await still(page)
}

/** Every address the page has been at, in order, including ones the app replaced straight away. */
export function addressesOf(page: Page): string[] {
  const seen: string[] = []
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) seen.push(frame.url())
  })
  return seen
}
