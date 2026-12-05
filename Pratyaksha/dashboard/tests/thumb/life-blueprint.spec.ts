import type { Locator, Page } from "@playwright/test"
import { test, expect, layoutReport } from "./helpers"

const CAREER = "Work that lets me build useful things."
const HEALTH = "Strong enough to carry my own shopping at 80."
const SIX_MONTHS = "Finish the first draft of the book."

const blueprint = (page: Page) => page.locator("#life-blueprint")

async function openFromProfile(page: Page, open: (url: string) => Promise<void>) {
  await open("/profile")
  await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible()
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none !important}" })
  const start = blueprint(page).getByRole("button", { name: /your blueprint$/ })
  await start.scrollIntoViewIfNeeded()
  await start.click()
}

const part = (page: Page, name: RegExp) => blueprint(page).getByRole("listitem").getByRole("button", { name })

/** Saturated teal, blue, violet or amber anywhere in the Blueprint: its palette is paper, ink, green and clay. */
function offPalette(scope: Locator) {
  return scope.evaluate((root) => {
    const bad = new Set<string>()
    const check = (el: Element, prop: string, value: string) => {
      const m = value.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/)
      if (!m || (m[4] !== undefined && Number(m[4]) < 0.05)) return
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])]
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      if (max - min < 40) return
      let h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4
      h = (h * 60 + 360) % 360
      if ((h >= 30 && h <= 65) || (h >= 165 && h <= 330)) bad.add(`${el.tagName.toLowerCase()} ${prop} ${value}`)
    }
    for (const el of [root, ...root.querySelectorAll("*")]) {
      const s = getComputedStyle(el)
      check(el, "color", s.color)
      check(el, "background", s.backgroundColor)
      if (parseFloat(s.borderTopWidth) > 0) check(el, "border", s.borderTopColor)
    }
    return [...bad]
  })
}

/** Controls in the Blueprint with no accessible name, and those under 44px on a phone. */
function controlReport(scope: Locator) {
  return scope.evaluate((root) => {
    const controls = [...root.querySelectorAll("button, textarea, a[href]")].filter((el) => el.getBoundingClientRect().height > 0)
    const named = (el: Element) => {
      if ((el as HTMLElement).innerText?.trim() || el.getAttribute("aria-label")) return true
      const id = el.getAttribute("id")
      return !!id && !!root.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim()
    }
    return {
      unlabelled: controls.filter((el) => !named(el)).map((el) => el.outerHTML.slice(0, 80)),
      small: controls
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.height < 43.5 || r.width < 43.5
        })
        .map((el) => `${(el as HTMLElement).innerText.trim().slice(0, 30)} ${Math.round(el.getBoundingClientRect().height)}`),
    }
  })
}

test.describe("Life Blueprint, phone, signed out", () => {
  test("answer a vision question, move to the next area, set a 6-month goal; it all survives a reload", async ({ page, open }) => {
    await openFromProfile(page, open)
    await expect(blueprint(page).getByText(/0 of 13 parts done/)).toBeVisible()

    await part(page, /Career and purpose/).click()
    await expect(blueprint(page).getByText(/Your vision · Question 1 of 7/)).toBeVisible()
    const field = blueprint(page).getByLabel("What does meaningful work look like for you?")
    await field.fill(CAREER)
    // The actions sit above the tab bar, within a thumb's reach.
    const next = blueprint(page).getByRole("button", { name: "Continue" })
    const box = (await next.boundingBox())!
    const tabs = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(tabs.y + 1)
    expect(box.y).toBeGreaterThan(page.viewportSize()!.height * 0.6)
    await next.click()
    await expect(blueprint(page).getByText(/Question 2 of 7/)).toBeVisible()

    await blueprint(page).getByRole("button", { name: "All parts" }).first().click()
    await expect(part(page, /Career and purpose/)).toContainText("1 of 7")
    await part(page, /Health and energy/).click()
    await blueprint(page).getByRole("textbox").fill(HEALTH)
    await blueprint(page).getByRole("button", { name: "Continue" }).click()

    await blueprint(page).getByRole("button", { name: "All parts" }).first().click()
    await part(page, /^6 months/).click()
    await expect(blueprint(page).getByRole("heading", { name: "6 months" })).toBeVisible()
    await blueprint(page).getByRole("textbox").fill(SIX_MONTHS)
    await blueprint(page).getByRole("button", { name: "Continue" }).click()
    await expect(blueprint(page).getByText(/Question 2 of 3/)).toBeVisible()

    await page.reload()
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible()
    const start = blueprint(page).getByRole("button", { name: "Open your blueprint" })
    await start.scrollIntoViewIfNeeded()
    await expect(blueprint(page).getByText(/3\s*answers/)).toBeVisible()
    await start.click()
    await expect(part(page, /Career and purpose/)).toContainText("1 of 7")
    await expect(part(page, /Health and energy/)).toContainText("1 of 6")
    await expect(part(page, /^6 months/)).toContainText("1 of 3")
    await part(page, /^6 months/).click()
    await expect(blueprint(page).getByRole("textbox")).toHaveValue(SIX_MONTHS)

    // The unlock journey reads these by question id and date.
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("pratyaksha-life-blueprint") || "{}"))
    const ids = (stored.responses as { questionId: string; answeredAt: string }[]).map((r) => r.questionId)
    expect(ids).toEqual(expect.arrayContaining(["career-v1", "health-v1", "6m-1"]))
    for (const r of stored.responses) expect(Date.parse(r.answeredAt)).not.toBeNaN()
  })

  for (const theme of ["light", "dark"] as const) {
    test.describe(theme, () => {
      test.use({ theme })
      test("no off-palette colour, every control named and 44px, no sideways scroll at 375", async ({ page, open }) => {
        await page.setViewportSize({ width: 375, height: 812 })
        await openFromProfile(page, open)
        const checks = async (where: string) => {
          expect(await offPalette(blueprint(page)), `${where}: colours`).toEqual([])
          const r = await controlReport(blueprint(page))
          expect(r.unlabelled, `${where}: unlabelled`).toEqual([])
          expect(r.small, `${where}: under 44px`).toEqual([])
          expect((await layoutReport(page)).horizontalScroll, `${where}: sideways scroll`).toBeNull()
        }
        await checks("contents")
        await part(page, /Career and purpose/).click()
        await checks("question")
      })
    })
  }
})
