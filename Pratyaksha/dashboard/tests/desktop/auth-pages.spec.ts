import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { settle } from "../support/ready"

/** Computed colours that are clearly blue, violet, teal or cyan (the Google G is an svg fill and is skipped). */
async function coolColours(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = []
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      if (el.closest("svg") && el.closest("button")?.textContent?.includes("Google")) continue
      const cs = getComputedStyle(el)
      for (const v of [cs.color, cs.backgroundColor, cs.borderTopColor]) {
        const m = v.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/)
        if (!m || (m[4] !== undefined && Number(m[4]) < 0.2)) continue
        const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])]
        if (Math.max(r, g, b) - Math.min(r, g, b) < 25) continue
        if (b >= r && b > g + 15) bad.push(v)
        if (g > r + 15 && b > r + 15 && Math.abs(g - b) < 15) bad.push(v)
      }
    }
    return bad
  })
}

for (const path of ["/login", "/signup?dev=1"]) {
  test.describe(path, () => {
    test("no classic nav, one h1", async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
      await expect(page.getByRole("link", { name: /^Logs$/ })).toHaveCount(0)
      await expect(page.getByRole("link", { name: /^Dashboard$/ })).toHaveCount(0)
      await expect(page.getByRole("link", { name: "Becoming, home" })).toBeVisible()
    })

    for (const scheme of ["light", "dark"] as const) {
      test(`no teal, blue or violet (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme })
        await page.goto(path)
        await settle(page)
        expect(await coolColours(page)).toEqual([])
      })
    }

    for (const width of [375, 1280]) {
      test(`no horizontal scroll at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.goto(path)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(over).toBeLessThanOrEqual(0)
      })
    }
  })
}

test("login shows the Google button and the demo link", { tag: "@quick" }, async ({ page }) => {
  await page.goto("/login")
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to your journal" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Continue as demo user" })).toBeVisible()
})

test("signup sends a visitor to sign in", { tag: "@quick" }, async ({ page }) => {
  await page.goto("/signup")
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByRole("link", { name: /^Logs$/ })).toHaveCount(0)
})
