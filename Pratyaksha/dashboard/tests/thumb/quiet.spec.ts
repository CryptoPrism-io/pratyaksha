import type { Page } from "@playwright/test"
import { test, expect } from "./helpers"

/** Asks the page to speak, to play a sound and to call another host, and reports what came of each. */
function tryToBeLoud(page: Page) {
  return page.evaluate(async () => {
    const quiet = (window as unknown as { __quiet: { spoken: number; played: number } }).__quiet
    window.speechSynthesis.speak(new SpeechSynthesisUtterance("This must not be heard."))
    await new Audio().play()
    const outside = await fetch("https://example.com/", { mode: "no-cors" }).then(
      () => "reached",
      () => "refused",
    )
    return { ...quiet, outside }
  })
}

test("a test run makes no sound and reaches no host but its own", { tag: "@quick" }, async ({ page, open, browser, baseURL }) => {
  await open("/today")
  expect(await tryToBeLoud(page)).toEqual({ spoken: 1, played: 1, outside: "refused" })

  // A context a test opens for itself is covered too.
  const context = await browser.newContext({ baseURL })
  const own = await context.newPage()
  await own.goto("/login")
  expect(await tryToBeLoud(own)).toEqual({ spoken: 1, played: 1, outside: "refused" })
  await context.close()
})
