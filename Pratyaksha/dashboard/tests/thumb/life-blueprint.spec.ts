import type { Locator, Page } from "@playwright/test"
import { test, expect, layoutReport } from "./helpers"

const CAREER = "Work that lets me build useful things."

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
  // The whole walk (three parts, Back, a reload of each) is in tests/desktop/life-blueprint.spec.ts;
  // the Blueprint is one component at every width. Here: what only a phone has, and one answer kept.
  test("the actions sit within a thumb's reach, and an answer survives a reload", async ({ page, open }) => {
    await openFromProfile(page, open)
    await expect(blueprint(page).getByText(/0 of 13 parts done/)).toBeVisible()

    await part(page, /Career and purpose/).click()
    await expect(blueprint(page).getByText(/Your vision · Question 1 of 7/)).toBeVisible()
    const field = blueprint(page).getByLabel("What does meaningful work look like for you?")
    await field.fill(CAREER)
    // The actions sit above the tab bar, within a thumb's reach.
    const next = blueprint(page).getByRole("button", { name: "Continue" })
    // The bar takes its place a frame or two after the question opens, so measure until it has.
    await expect(async () => {
      const box = (await next.boundingBox())!
      const tabs = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(tabs.y + 1)
      expect(box.y).toBeGreaterThan(page.viewportSize()!.height * 0.6)
    }).toPass({ timeout: 5000 })
    await next.click()
    await expect(blueprint(page).getByText(/Question 2 of 7/)).toBeVisible()

    await page.reload()
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible()
    const start = blueprint(page).getByRole("button", { name: "Open your blueprint" })
    await start.scrollIntoViewIfNeeded()
    await expect(blueprint(page).getByText(/1\s*answer/)).toBeVisible()
    await start.click()
    await expect(part(page, /Career and purpose/)).toContainText("1 of 7")
    await part(page, /Career and purpose/).click()
    await expect(blueprint(page).getByRole("textbox")).toHaveValue(CAREER)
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
