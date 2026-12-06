import type { Page, Route } from "@playwright/test"

/** A stand-in for the public-page API, for UI tests: one signed-in person's page plus pages anyone can read. */
export interface FakePublicApi {
  /** The signed-in person's stored page, or null when it is off. */
  mine: Record<string, unknown> | null
  hidden: boolean
  /** Other people's pages, by handle. */
  pages: Record<string, Record<string, unknown>>
  /** Handles the availability check refuses. */
  taken: string[]
  puts: Record<string, unknown>[]
  deletes: number
  reports: string[]
  /** Makes the next write fail, once. */
  failNext: boolean
  /** Fulfils the route when it is a public-page call; returns whether it did. */
  handle(route: Route): Promise<boolean>
}

export const STAMP = "2026-12-06T08:30:00.000Z"

export function fakePublicApi(): FakePublicApi {
  const api: FakePublicApi = {
    mine: null,
    hidden: false,
    pages: {},
    taken: ["taken-name"],
    puts: [],
    deletes: 0,
    reports: [],
    failNext: false,
    async handle(route) {
      const req = route.request()
      const { pathname } = new URL(req.url())
      const method = req.method()
      if (pathname === "/api/public-profile") {
        if (method !== "GET" && api.failNext) {
          api.failNext = false
          await route.fulfill({ status: 500, json: { success: false, error: "boom" } })
          return true
        }
        if (method === "PUT") {
          const body = req.postDataJSON() as Record<string, unknown>
          api.puts.push(body)
          if (api.taken.includes(String(body.handle))) {
            await route.fulfill({ status: 409, json: { success: false, code: "handle-taken", error: "That handle is taken. Try another." } })
            return true
          }
          api.mine = { ...body, updatedAt: STAMP }
        } else if (method === "DELETE") {
          api.deletes++
          api.mine = null
        }
        await route.fulfill({ json: { success: true, snapshot: api.mine, hidden: api.hidden } })
        return true
      }
      const available = /^\/api\/public\/handle\/([^/]+)\/available$/.exec(pathname)
      if (available) {
        const free = !api.taken.includes(decodeURIComponent(available[1]))
        await route.fulfill({ json: free ? { success: true, available: true } : { success: true, available: false, reason: "taken" } })
        return true
      }
      const report = /^\/api\/public\/([^/]+)\/report$/.exec(pathname)
      if (report && method === "POST") {
        api.reports.push(report[1])
        await route.fulfill({ status: 202, json: { success: true } })
        return true
      }
      const page = /^\/api\/public\/([^/]+)$/.exec(pathname)
      if (page && method === "GET") {
        const handle = decodeURIComponent(page[1])
        const snapshot = api.pages[handle] ?? (api.mine && api.mine.handle === handle && !api.hidden ? api.mine : null)
        if (snapshot) await route.fulfill({ json: { success: true, snapshot } })
        else await route.fulfill({ status: 404, json: { success: false, error: "There is no public page here." } })
        return true
      }
      return false
    },
  }
  return api
}

/** Twelve Mondays ending 30 November 2026, with a few entries in most weeks. */
export function demoWeeks(tones = false) {
  const counts = [0, 2, 3, 1, 4, 5, 0, 3, 6, 4, 7, 5]
  return counts.map((petals, i) => {
    const start = new Date(Date.UTC(2026, 8, 14 + i * 7)).toISOString().slice(0, 10)
    const mix = Array.from({ length: petals }, (_, p) => (p % 4 === 3 ? "negative" : p % 3 === 2 ? "neutral" : "positive")).sort(
      (a, b) => ["positive", "neutral", "negative"].indexOf(a) - ["positive", "neutral", "negative"].indexOf(b),
    )
    return tones ? { start, petals, tones: mix } : { start, petals }
  })
}

export function demoPage(handle: string, over: Record<string, unknown> = {}) {
  return {
    v: 1,
    handle,
    show: { garden: true, colours: false, stage: true, badges: true, streak: true },
    onWall: false,
    weeks: demoWeeks(),
    stage: "caterpillar",
    badges: ["first-entry", "streak-7", "entries-25", "weeks-4", "stage-deep"],
    streak: 14,
    since: "2026-08",
    updatedAt: STAMP,
    ...over,
  }
}

/** Every string anywhere inside a value. */
export function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) return value.flatMap(stringsIn)
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => [k, ...stringsIn(v)])
  return []
}

/** The section on Profile, once it has finished finding out whether the page is on. */
export async function publicSection(page: Page) {
  const section = page.locator("#public-page")
  await section.scrollIntoViewIfNeeded()
  await section.getByText(/^(Off\. If you turn it on|On\. Anyone with the link|A public page shows your own journey)/).waitFor()
  return section
}
