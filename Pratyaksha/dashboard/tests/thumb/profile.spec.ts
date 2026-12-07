import { readFile } from "node:fs/promises"
import type { Page } from "@playwright/test"
import { test, expect, record, daysAgo, layoutReport } from "./helpers"

async function ready(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible()
  await expect(page.getByRole("group", { name: "Journal numbers" })).toBeVisible()
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none !important}" })
}

const rowValue = (page: Page, label: string) =>
  page.getByRole("group", { name: "Journal numbers" }).locator("> div").filter({ has: page.getByText(label, { exact: true }) }).locator("span").nth(1)

async function downloadJson(page: Page) {
  const button = page.getByRole("button", { name: "Download entries (JSON)" })
  await button.scrollIntoViewIfNeeded()
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()])
  return JSON.parse(await readFile((await download.path())!, "utf8"))
}

/** Saturated colours in the blue, violet or amber hue bands: the palette is paper, ink, green and clay only. */
function offPalette(page: Page) {
  return page.evaluate(() => {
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
      if ((h >= 35 && h <= 65) || (h >= 190 && h <= 320)) bad.add(`${el.tagName.toLowerCase()} ${prop} ${value}`)
    }
    for (const el of document.querySelectorAll("main *")) {
      const s = getComputedStyle(el)
      check(el, "color", s.color)
      check(el, "background", s.backgroundColor)
      if (parseFloat(s.borderTopWidth) > 0) check(el, "border", s.borderTopColor)
    }
    return [...bad]
  })
}

/** Page controls without visible words (the size rule is the suite's own 44px check). */
function unlabelled(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("main :is(a[href], button, select, summary, [role=radio])")]
      .filter((el) => el.getBoundingClientRect().height > 0 && !el.closest(".sr-only") && !((el as HTMLElement).innerText || "").trim())
      .map((el) => el.outerHTML.slice(0, 80)),
  )
}

test.describe("Profile, phone, signed out", () => {
  test("at most one demo line, true copy, one streak number", async ({ page, open }) => {
    await open("/profile")
    await ready(page)
    expect(await page.getByText(/Demo journal/).count()).toBeLessThanOrEqual(1)
    const body = await page.locator("body").innerText()
    expect(body).not.toMatch(/airtable/i)
    expect(body).not.toMatch(/coming soon/i)
    expect(body).not.toMatch(/delete all data/i)
    await expect(page.locator("main").getByText(/streak/i)).toHaveCount(2)
    const streak = (await rowValue(page, "Current streak (days)").innerText()).trim()
    await expect(page.getByText(new RegExp(`current streak ${streak} days?\\.`))).toBeVisible()
  })

  test("downloads the demo journal with the count shown", async ({ page, open }) => {
    await open("/profile")
    await ready(page)
    // The row shows a placeholder until the journal has loaded, so wait for a real count.
    await expect(rowValue(page, "Entries")).toHaveText(/^[1-9]\d*$/)
    const shown = Number(await rowValue(page, "Entries").innerText())
    const file = await downloadJson(page)
    expect(file.demo).toBe(true)
    expect(file.count).toBe(shown)
  })

  for (const width of [375, 390]) {
    test(`fits, 44px labelled controls at ${width}px`, async ({ page, open }) => {
      await page.setViewportSize({ width, height: 844 })
      await open("/profile")
      await ready(page)
      const r = await layoutReport(page)
      expect(r.horizontalScroll).toBeNull()
      expect(r.small).toEqual([])
      expect(await unlabelled(page)).toEqual([])
    })
  }
})

for (const theme of ["light", "dark"] as const) {
  test.describe(`Profile, phone, ${theme}`, () => {
    test.use({ theme, colorScheme: theme })
    test("no blue, violet or amber", async ({ page, open }) => {
      await open("/profile")
      await ready(page)
      expect(await offPalette(page)).toEqual([])
    })
  })
}

test.describe("Profile, phone, signed in", () => {
  test.use({ signedIn: true })
  test("downloads the account's entries", { tag: "@quick" }, async ({ page, open, api }) => {
    api.entries = [record({ id: "a1", date: new Date() }), record({ id: "a2", date: daysAgo(2) })]
    await open("/profile")
    await ready(page)
    await expect(page.getByText("e2e@example.com")).toBeVisible()
    await expect(rowValue(page, "Entries")).toHaveText("2")
    const file = await downloadJson(page)
    expect(file.demo).toBe(false)
    expect(file.count).toBe(2)
  })
})
