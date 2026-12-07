import { test, expect, settle, expectLayout, weekEntries, tabBar } from "./helpers"

const SCREENS = ["/today", "/journal", "/patterns", "/patterns?view=summaries", "/patterns?view=compare", "/write", "/chat"]

test("every screen loads at phone width with no page error", { tag: "@quick" }, async ({ page, open }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`))
  for (const url of [...SCREENS, "/profile", "/login"]) {
    await open(url)
    await settle(page)
    await expect(page.getByRole("heading", { level: 1 }).first(), url).toBeVisible()
    await expect(page.locator("body"), url).not.toContainText(/NaN|undefined/)
  }
  expect(errors).toEqual([])
})

for (const signedIn of [false, true]) {
  test.describe(`layout, ${signedIn ? "signed in" : "signed out"}`, () => {
    test.use({ signedIn })
    for (const url of SCREENS) {
      test(`${url}`, async ({ page, open, api }) => {
        if (signedIn) api.entries = weekEntries()
        await open(url)
        await settle(page)
        await expectLayout(page, `${signedIn ? "in" : "out"}-${url.replace(/[^a-z]+/gi, "_")}`)
        await expect(tabBar(page)).toBeVisible()
      })
    }
  })
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`theme ${theme}`, () => {
    test.use({ signedIn: true, theme })
    for (const url of ["/today", "/journal", "/patterns", "/patterns?view=compare", "/write"]) {
      test(`${url}`, { tag: url === "/today" ? "@quick" : [] }, async ({ page, open, api }) => {
        api.entries = weekEntries()
        await open(url)
        await settle(page)
        const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"))
        expect(isDark).toBe(theme === "dark")
        // Any text element whose colour is within a hair of the nearest opaque background is invisible.
        const invisible = await page.evaluate(() => {
          const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
          const bgOf = (el: Element) => {
            for (let n: Element | null = el; n; n = n.parentElement) {
              const [r, g, b, a = 1] = parse(getComputedStyle(n).backgroundColor)
              if (a > 0.9) return [r, g, b]
            }
            return [255, 255, 255]
          }
          const lum = ([r, g, b]: number[]) => {
            const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
          }
          const out: string[] = []
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
          for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            const text = t.textContent?.trim()
            const el = t.parentElement
            if (!text || !el || el.closest("script,style,[data-sonner-toaster]")) continue
            const r = el.getBoundingClientRect()
            if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === "hidden") continue
            const [cr, cg, cb] = parse(getComputedStyle(el).color)
            const l1 = lum([cr, cg, cb]), l2 = lum(bgOf(el))
            const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
            if (ratio < 1.5) out.push(`${text.slice(0, 30)} ratio ${ratio.toFixed(2)}`)
          }
          return out
        })
        await page.addStyleTag({ content: "[data-sonner-toaster]{display:none !important}" })
        await page.screenshot({ path: `tests/thumb/shots/theme-${theme}-${url.replace(/[^a-z]+/gi, "_")}.png` })
        expect(invisible, "text with contrast under 1.5:1").toEqual([])
      })
    }
  })
}
