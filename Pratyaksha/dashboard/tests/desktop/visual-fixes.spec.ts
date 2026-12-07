import { devices, type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { settle } from "../support/ready"
import { record, daysAgo, UID } from "../thumb/helpers"

const PAGES = ["/today", "/journal", "/write", "/patterns", "/chat"]

/** Signed out: the demo journal. Onboarding is marked done so nothing covers the page. */
async function demo(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
    } catch {
      /* storage blocked */
    }
  })
}

async function signedInWith(page: Page, entries: Record<string, unknown>[]) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries } })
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

async function open(page: Page, path: string) {
  await page.goto(`${path}?desktop=new`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
}

async function openOverview(page: Page) {
  await open(page, "/patterns")
  await expect(page.locator("[data-chart-card]")).toHaveCount(10)
  // Charts load lazily; wait until every preview has drawn something.
  await expect
    .poll(() => page.locator("[data-preview]").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 60).length), { timeout: 15_000 })
    .toBe(0)
}

/** Purple or violet: a hue between about 255 and 300 degrees with real saturation. */
function purpleOnPage(page: Page) {
  return page.evaluate(() => {
    const hue = (r: number, g: number, b: number) => {
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      if (max - min < 40) return null
      let h = 0
      if (max === r) h = ((g - b) / (max - min)) % 6
      else if (max === g) h = (b - r) / (max - min) + 2
      else h = (r - g) / (max - min) + 4
      return (h * 60 + 360) % 360
    }
    const found: string[] = []
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el)
      for (const value of [cs.color, cs.backgroundColor, cs.borderTopColor, cs.fill, cs.stroke]) {
        const m = value?.match(/rgba?\(([\d.]+),? ([\d.]+),? ([\d.]+)(?:,? \/?\s*([\d.]+))?/)
        if (!m || (m[4] !== undefined && Number(m[4]) < 0.15)) continue
        const h = hue(Number(m[1]), Number(m[2]), Number(m[3]))
        if (h !== null && h >= 255 && h <= 300) found.push(`${el.tagName} ${value}`)
      }
    }
    return found.slice(0, 5)
  })
}

test("no element on any desktop page is purple or violet", async ({ page }) => {
  await demo(page)
  for (const path of PAGES) {
    await open(page, path)
    await settle(page)
    expect(await purpleOnPage(page), path).toEqual([])
  }
})

test("the chart Explain button has a text label and a failed request reads as a plain sentence", async ({ page }) => {
  await demo(page)
  let fail: "empty" | "network" = "empty"
  await page.route("**/api/explain", (route) => (fail === "empty" ? route.fulfill({ status: 502, body: "" }) : route.abort("failed")))
  await open(page, "/today")
  const explain = page.getByRole("button", { name: "Explain", exact: true }).first()
  await expect(explain).toBeVisible()
  await explain.click()
  const alert = page.getByRole("alert").filter({ hasText: "Could not explain this chart right now. Try again." })
  await expect(alert).toBeVisible()
  await expect(page.getByText(/json|Failed to execute|Unexpected/i)).toHaveCount(0)
  fail = "network"
  await alert.getByRole("button", { name: "Try again" }).click()
  await expect(alert).toBeVisible()
  expect(await purpleOnPage(page)).toEqual([])
})

test("the Explain panel offers Sign in when the server asks for it", async ({ page }) => {
  await demo(page)
  await page.route("**/api/explain", (route) => route.fulfill({ status: 401, json: { success: false, error: "auth" } }))
  await open(page, "/today")
  await page.getByRole("button", { name: "Explain", exact: true }).first().click()
  const alert = page.getByRole("alert")
  await expect(alert).toContainText("Sign in to explain charts")
  await expect(alert.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login")
})

test("the sidebar stays in view after scrolling Overview to the bottom", async ({ page }) => {
  await demo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await openOverview(page)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500)
  const box = (await page.locator("aside").boundingBox())!
  expect(box.y).toBe(0)
  expect(box.height).toBe(800)
  const link = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Chat" })
  await expect(link).toBeInViewport()
  const center = (await link.boundingBox())!
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.textContent, [center.x + center.width / 2, center.y + center.height / 2])
  expect(hit).toBe("Chat")
})

test("one sidebar item is current, and Write is a flat green button, not styled like the current one", async ({ page }) => {
  await demo(page)
  const nav = page.getByRole("navigation", { name: "Main" })
  const look = (name: string) =>
    nav.getByRole("link", { name }).evaluate((el) => {
      const cs = getComputedStyle(el)
      return { bg: cs.backgroundColor, border: cs.borderTopWidth, weight: cs.fontWeight }
    })
  for (const path of ["/today", "/journal", "/patterns"]) {
    await open(page, path)
    await expect(nav.locator("[aria-current=page]")).toHaveCount(1)
    const current = await nav.locator("[aria-current=page]").textContent()
    const write = await look("Write")
    const active = await look(current!)
    expect(write.bg).not.toBe(active.bg)
    expect(write.weight).not.toBe(active.weight)
    expect(write.border).toBe("1px")
  }
  await open(page, "/write")
  await expect(nav.locator("[aria-current=page]")).toHaveText("Write")
  const writeOn = await look("Write")
  await open(page, "/today")
  expect(writeOn.bg).toBe((await look("Today")).bg)
})

test("on desktop a glossary word opens a small popover beside it and the page stays in view", async ({ page }) => {
  await signedInWith(page, [record({ id: "a1", date: daysAgo(0), mode: "Calm", snapshot: "Calm morning walk", type: "Reflection" })])
  await page.goto("/journal?desktop=new&entry=a1")
  const pane = page.getByRole("article", { name: "Selected entry" })
  const word = pane.getByRole("button", { name: "Calm", exact: true })
  await word.click()
  const popover = page.locator("[data-glossary-popover]")
  await expect(popover).toBeVisible()
  await expect(popover).toContainText("You sounded settled and unhurried.")
  const p = (await popover.boundingBox())!
  const w = (await word.boundingBox())!
  expect(p.width).toBeLessThan(400)
  // Below the word (the popover may tuck a few pixels into the word's dotted underline)
  expect(p.y).toBeGreaterThanOrEqual(w.y + w.height - 4)
  expect(Math.abs(p.x - w.x)).toBeLessThan(40)
  // No overlay dims the page: the point beside the popover is still the page.
  const under = await page.evaluate(() => document.elementFromPoint(window.innerWidth - 40, window.innerHeight - 40)?.closest("[data-state=open][role=dialog], .fixed.inset-0"))
  expect(under).toBeNull()
  // Escape closes it once focus has moved into it, as it does for a person
  await expect(popover).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(popover).toBeHidden()
})

test.describe("phone", () => {
  const { defaultBrowserType: _unused, ...iphone } = devices["iPhone 14"]
  test.use(iphone)

  test("a glossary word still opens the bottom sheet", async ({ page }) => {
    await signedInWith(page, [record({ id: "a1", date: daysAgo(0), mode: "Calm", snapshot: "Calm morning walk", type: "Reflection" })])
    await page.goto("/journal?ui=thumb")
    await page.getByText("Calm morning walk").first().click()
    await page.getByRole("dialog").getByRole("button", { name: "Calm", exact: true }).click()
    const sheet = page.getByRole("dialog").filter({ hasText: "What this word means" })
    await expect(sheet).toBeVisible()
    await expect(page.locator("[data-glossary-popover]")).toHaveCount(0)
  })
})

test("no Overview chart card clips its content", async ({ page }) => {
  await demo(page)
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await openOverview(page)
    const clipped = await page.locator("[data-chart-card]").evaluateAll((cards) =>
      cards.flatMap((card) => {
        const box = card.getBoundingClientRect()
        const out: string[] = []
        const id = (card as HTMLElement).dataset.chartCard
        if (card.scrollHeight > card.clientHeight + 1) out.push(`${id} scroll ${card.scrollHeight}/${card.clientHeight}`)
        for (const el of card.querySelectorAll("*")) {
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0 || getComputedStyle(el).display === "none") continue
          if (el.closest(".recharts-tooltip-wrapper")) continue
          if (r.bottom > box.bottom + 1) {
            out.push(`${id} ${el.tagName} bottom ${Math.round(r.bottom - box.bottom)}px`)
            break
          }
        }
        return out
      }),
    )
    expect(clipped, `at ${width}px`).toEqual([])
  }
})

test("Modes legend colours follow tone: gain, loss or neutral, matching the ring", async ({ page }) => {
  await demo(page)
  await openOverview(page)
  const legend = page.locator("[data-legend]").first()
  await expect(legend).toBeAttached()
  const swatches = await legend.locator("[data-legend-item]").evaluateAll((items) =>
    items.map((li) => ({ label: li.firstChild?.nextSibling?.textContent ?? "", color: getComputedStyle(li.querySelector("[data-swatch]")!).backgroundColor })),
  )
  // The chart tone tokens (chartTheme.ts), as the browser computes them.
  const TONES = await page.evaluate(() =>
    ["hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))"].map((c) => {
      const probe = document.createElement("i")
      probe.style.color = c
      document.body.append(probe)
      const rgb = getComputedStyle(probe).color
      probe.remove()
      return rgb
    }),
  )
  expect(new Set(swatches.map((s) => s.color)).size).toBeGreaterThan(1)
  for (const s of swatches.filter((s) => s.label !== "Others")) expect(TONES, s.label).toContain(s.color)
  const ring = await page
    .locator("[data-chart-card=modes] .recharts-pie-sector path")
    .evaluateAll((paths) => [...new Set(paths.map((p) => getComputedStyle(p).fill))])
  for (const fill of ring) expect(TONES).toContain(fill)
})

test("Overview uses at most six font sizes", async ({ page }) => {
  await demo(page)
  await openOverview(page)
  const sizes = await page.evaluate(() => {
    const set = new Set<string>()
    for (const el of document.querySelectorAll("main *")) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue
      if (el.getBoundingClientRect().width === 0) continue
      set.add(getComputedStyle(el).fontSize)
    }
    return [...set]
  })
  expect(sizes.length, sizes.join(", ")).toBeLessThanOrEqual(6)
})

for (const path of ["/patterns", "/today"]) {
  test(`no control on ${path} is under 32px`, async ({ page }) => {
    await demo(page)
    if (path === "/patterns") await openOverview(page)
    else {
      await open(page, path)
      await settle(page)
    }
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("a[href], button, select, input, [role=button], [role=tab], [role=combobox]")]
        .filter((el) => !el.closest("[inert], [aria-hidden=true]"))
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 31.5 || r.height < 31.5))
        .map(({ el, r }) => `${(el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
    expect(small).toEqual([])
  })
}

test("on desktop a karma bonus is a quiet line in the top bar, not a toast", async ({ page }) => {
  await demo(page)
  await open(page, "/today")
  // A first visit earns the launch gift a second after load.
  const bonus = page.getByTestId("karma-bonus")
  await expect(bonus).toBeVisible({ timeout: 5000 })
  await expect(bonus).toContainText("Karma")
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
  await expect(bonus).toBeHidden({ timeout: 10_000 })
})
