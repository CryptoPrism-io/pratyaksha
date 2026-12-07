import { readFile } from "node:fs/promises"
import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, UID } from "../thumb/helpers"

const MINE = [
  record({ id: "p1", date: new Date(), text: "Today's words" }),
  record({ id: "p2", date: daysAgo(1) }),
  record({ id: "p3", date: daysAgo(1) }),
  record({ id: "p4", date: daysAgo(5) }),
]

async function signedOut(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
    } catch {
      /* storage blocked */
    }
  })
}

async function signedIn(page: Page) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries: MINE } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript((uid) => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
      localStorage.setItem(
        "pratyaksha-test-user",
        JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
      )
    } catch {
      /* storage blocked */
    }
  }, UID)
}

async function open(page: Page) {
  await page.goto("/profile?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible()
  await expect(page.getByRole("group", { name: "Journal numbers" })).toBeVisible()
}

const rowValue = (page: Page, label: string) =>
  page.getByRole("group", { name: "Journal numbers" }).locator("> div").filter({ has: page.getByText(label, { exact: true }) }).locator("span").nth(1)

async function downloadJson(page: Page) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download entries (JSON)" }).click()])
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

/** Controls in the page that are too small or have no visible words. */
function badControls(page: Page, min: number) {
  return page.evaluate((min) => {
    const out: string[] = []
    for (const el of document.querySelectorAll("main :is(a[href], button, input, select, summary, [role=radio])")) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || el.closest(".sr-only")) continue
      const text = ((el as HTMLElement).innerText || "").trim()
      if (r.height < min - 0.5 || r.width < min - 0.5) out.push(`${text || el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`)
      if (!text && el.tagName !== "INPUT") out.push(`${el.tagName} has no visible label`)
    }
    return out
  }, min)
}

test.describe("Profile, new desktop", () => {
  test("signed out: one demo line, true copy, one streak number", async ({ page }) => {
    await signedOut(page)
    await open(page)
    await expect(page.getByText(/Demo journal/)).toHaveCount(1)
    const body = await page.locator("body").innerText()
    expect(body).not.toMatch(/airtable/i)
    expect(body).not.toMatch(/coming soon/i)
    expect(body).not.toMatch(/delete all data/i)
    await expect(page.getByText("Your entries are stored in Becoming's database on AWS. Only your signed-in account can read them.")).toBeVisible()

    await expect(page.locator("main").getByText(/streak/i)).toHaveCount(2) // the lead sentence and the row
    const streak = (await rowValue(page, "Current streak (days)").innerText()).trim()
    await expect(page.getByText(new RegExp(`current streak ${streak} days?\\.`))).toBeVisible()
  })

  test("signed out: the download is the demo journal, with the count shown", async ({ page }) => {
    await signedOut(page)
    await open(page)
    // The row shows a placeholder until the journal has loaded, so wait for a real count.
    await expect(rowValue(page, "Entries")).toHaveText(/^[1-9]\d*$/)
    const shown = Number(await rowValue(page, "Entries").innerText())
    const file = await downloadJson(page)
    expect(file.demo).toBe(true)
    expect(file.count).toBe(shown)
    expect(file.entries).toHaveLength(shown)
  })

  test("signed in: the download holds the account's entries", async ({ page }) => {
    await signedIn(page)
    await open(page)
    await expect(page.getByText("e2e@example.com")).toBeVisible()
    await expect(rowValue(page, "Entries")).toHaveText(String(MINE.length))
    await expect(rowValue(page, "Days written")).toHaveText("3")
    const file = await downloadJson(page)
    expect(file.demo).toBe(false)
    expect(file.count).toBe(MINE.length)
    expect(file.entries.map((e: { id: string }) => e.id).sort()).toEqual(["p1", "p2", "p3", "p4"])
  })

  for (const theme of ["light", "dark"] as const) {
    test(`no blue, violet or amber in ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme })
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme)
      await signedOut(page)
      await open(page)
      expect(await offPalette(page)).toEqual([])
    })
  }

  for (const width of [1280, 1440]) {
    test(`fits and has labelled 32px controls at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await signedOut(page)
      await open(page)
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(scroll).toBeLessThanOrEqual(0)
      expect(await badControls(page, 32)).toEqual([])
    })
  }
})
