import type { Page, Route } from "@playwright/test"
import path from "node:path"
import { test as base, expect } from "../support/quiet"
import { still } from "../support/ready"

export { settle, still, addressesOf } from "../support/ready"

export const SHOTS = path.join(process.cwd(), "tests/thumb/shots")
export const UID = "thumb-e2e-user"

export interface ApiCall {
  method: string
  path: string
  body: unknown
}

export type Handler = (call: ApiCall, route: Route) => Promise<boolean | void> | boolean | void

export interface Api {
  calls: ApiCall[]
  /** Entries returned by GET /api/entries; mutate to change later responses. */
  entries: Record<string, unknown>[]
  /** Runs before the defaults; return true when it fulfilled the route itself. */
  handler: Handler | null
  writes(): ApiCall[]
}

const pad = (n: number) => String(n).padStart(2, "0")
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}
export const mondayOfThisWeek = () => {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

export interface EntryOpts {
  id: string
  date: Date
  text?: string
  mode?: string
  sentiment?: "Positive" | "Negative" | "Neutral"
  type?: string
  status?: "pending" | "failed"
  starred?: boolean
  snapshot?: string
  nextAction?: string
}

/** One record in the shape GET /api/entries returns. */
export function record(o: EntryOpts) {
  const done = !o.status
  return {
    id: o.id,
    createdTime: o.date.toISOString(),
    fields: {
      Name: o.snapshot ?? `Entry ${o.id}`,
      Type: done ? (o.type ?? "Reflection") : "",
      Date: iso(o.date),
      Text: o.text ?? `Words for ${o.id}`,
      User_ID: UID,
      "Inferred Mode": done ? (o.mode ?? "Calm") : "",
      "Entry Sentiment (AI)": done ? (o.sentiment ?? "Positive") : "",
      Snapshot: done ? (o.snapshot ?? `Summary ${o.id}`) : "",
      "Next Action": done ? (o.nextAction ?? "") : "",
      "Is Bookmarked?": o.starred ?? false,
      "Is Deleted?": false,
      "Processing Status": o.status ?? "",
    },
  }
}

/** Three entries this week and two last week, so every Today/Patterns figure has a known value. */
export function weekEntries() {
  const mon = mondayOfThisWeek()
  const lastWeek = (back: number) => {
    const d = new Date(mon)
    d.setDate(d.getDate() - back)
    return d
  }
  return [
    record({ id: "w1", date: new Date(), mode: "Calm", sentiment: "Positive", nextAction: "Walk after lunch" }),
    record({ id: "w2", date: mon, mode: "Calm", sentiment: "Positive" }),
    record({ id: "w3", date: mon, mode: "Anxious", sentiment: "Negative" }),
    record({ id: "l1", date: lastWeek(2), mode: "Calm", sentiment: "Positive" }),
    record({ id: "l2", date: lastWeek(4), mode: "Anxious", sentiment: "Negative" }),
  ]
}

async function installApi(page: Page, api: Api) {
  await page.route("**/api/**", async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    let body: unknown = null
    try {
      body = req.postDataJSON()
    } catch {
      body = req.postData()
    }
    const call: ApiCall = { method: req.method(), path: url.pathname + url.search, body }
    api.calls.push(call)
    if (api.handler && (await api.handler(call, route))) return
    if (req.method() === "GET" && url.pathname === "/api/entries") {
      return route.fulfill({ json: { success: true, entries: api.entries } })
    }
    return route.fulfill({ json: { success: true } })
  })
}

interface Fixtures {
  api: Api
  signedIn: boolean
  theme: "light" | "dark"
  open: (url: string) => Promise<void>
}

export const test = base.extend<Fixtures>({
  signedIn: [false, { option: true }],
  theme: ["light", { option: true }],
  api: async ({ page }, use) => {
    const api: Api = {
      calls: [],
      entries: [],
      handler: null,
      writes: () => api.calls.filter((c) => c.method !== "GET"),
    }
    await installApi(page, api)
    await use(api)
  },
  open: async ({ page, api: _api, signedIn, theme }, use) => {
    await page.addInitScript(
      ({ signedIn, theme, uid }) => {
        try {
          localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
          localStorage.setItem("theme", theme)
          if (signedIn) {
            localStorage.setItem(
              "pratyaksha-test-user",
              JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
            )
          }
        } catch {
          /* storage blocked */
        }
      },
      { signedIn, theme, uid: UID },
    )
    await use(async (url: string) => {
      const withUi = /[?&]ui=/.test(url) ? url : url + (url.includes("?") ? "&" : "?") + "ui=thumb"
      await page.goto(withUi)
    })
  },
})

export { expect }

export interface LayoutReport {
  horizontalScroll: { scrollWidth: number; innerWidth: number } | null
  small: string[]
  covered: string[]
  dockOverlaps: string[]
}

/** Measures what a person would hit: overflow, tiny tap targets, controls covered by another layer. */
export async function layoutReport(page: Page): Promise<LayoutReport> {
  return page.evaluate(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const doc = document.documentElement
    const label = (el: Element) => {
      const t = ((el as HTMLElement).innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 30)
      return `${el.tagName.toLowerCase()}[${t}]`
    }
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const s = getComputedStyle(el)
      if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false
      if (s.clip && s.clip !== "auto" && r.width <= 1) return false
      if (r.width <= 1 || r.height <= 1) return false
      if (el.closest("[aria-hidden='true'], [inert]")) return false
      if ((el as HTMLButtonElement).disabled && false) return false
      return true
    }
    const sel = "a[href], button, input:not([type=hidden]), textarea, select, [role=button], [role=radio], [role=tab], [role=link], [tabindex]:not([tabindex='-1'])"
    const modal = document.querySelector("[role=dialog][data-state=open], [role=alertdialog][data-state=open], [role=dialog]:not([data-state]), [role=alertdialog]:not([data-state])")
    const scope: ParentNode = modal ?? document
    const controls = [...scope.querySelectorAll(sel)].filter(visible)
    const small = controls
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width < 43.5 || r.height < 43.5
      })
      .map((el) => {
        const r = el.getBoundingClientRect()
        return `${label(el)} ${Math.round(r.width)}x${Math.round(r.height)}`
      })
    const isFixed = (el: Element) => {
      for (let n: Element | null = el; n; n = n.parentElement) if (getComputedStyle(n).position === "fixed") return true
      return false
    }
    const covered: string[] = []
    const fixedControls = controls.filter(isFixed)
    for (const el of fixedControls) {
      const r = el.getBoundingClientRect()
      const x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2))
      const y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2))
      const top = document.elementFromPoint(x, y)
      if (top && !el.contains(top) && !top.contains(el)) covered.push(`${label(el)} covered by ${label(top)}`)
    }
    const dockOverlaps: string[] = []
    for (let i = 0; i < fixedControls.length; i++) {
      for (let j = i + 1; j < fixedControls.length; j++) {
        const a = fixedControls[i].getBoundingClientRect()
        const b = fixedControls[j].getBoundingClientRect()
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (w > 2 && h > 2 && !fixedControls[i].contains(fixedControls[j]) && !fixedControls[j].contains(fixedControls[i])) {
          dockOverlaps.push(`${label(fixedControls[i])} x ${label(fixedControls[j])}`)
        }
      }
    }
    return {
      horizontalScroll: doc.scrollWidth > vw + 1 || document.body.scrollWidth > vw + 1 ? { scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth), innerWidth: vw } : null,
      small,
      covered,
      dockOverlaps,
    }
  })
}

/** Soft-asserts the layout rules, saving a screenshot first when any fail. */
export async function expectLayout(page: Page, name: string) {
  // A sheet still sliding in, or a chart still drawing, measures as off the screen.
  await still(page)
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none !important}" })
  const r = await layoutReport(page)
  const bad = !!r.horizontalScroll || r.small.length > 0 || r.covered.length > 0 || r.dockOverlaps.length > 0
  if (bad) await page.screenshot({ path: path.join(SHOTS, `layout-${name}.png`) })
  expect.soft(r.horizontalScroll, `${name}: horizontal scroll`).toBeNull()
  expect.soft(r.small, `${name}: tap targets under 44x44`).toEqual([])
  expect.soft(r.covered, `${name}: controls covered by another layer`).toEqual([])
  expect.soft(r.dockOverlaps, `${name}: docked controls overlapping`).toEqual([])
}

/**
 * A new account is given karma a second after the app loads. Resolves once that has happened, so a
 * test can then say what the gift did or did not show.
 */
export async function giftLanded(page: Page) {
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("pratyaksha-gamification") ?? "{}").lastAutoGift ?? null))
    .not.toBeNull()
  await still(page)
}

export const tabBar = (page: Page) => page.getByRole("navigation", { name: "Main" })
