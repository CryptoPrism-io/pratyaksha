import { test, expect } from "@playwright/test"
import express from "express"
import { readFileSync } from "node:fs"
import path from "node:path"
import type { AddressInfo } from "node:net"
import type { Server } from "node:http"
import { requireAdmin, requireUser } from "../../server/lib/auth"
import { mountPublicProfile, type PublicProfileRow, type PublicProfileStore } from "../../server/routes/publicProfile"
import type { PublicSnapshot } from "../../server/lib/publicSnapshot"

// Tokens in these tests are "token-for-<uid>"; anything else is treated as forged.
const verify = async (token: string) => {
  if (!token.startsWith("token-for-")) throw Object.assign(new Error("bad token"), { code: "auth/argument-error" })
  return token.slice("token-for-".length)
}

/** The whole of the storage the routes get: a map of rows. There is no journal behind it to leak. */
function memoryStore() {
  const rows = new Map<string, PublicProfileRow>()
  const store: PublicProfileStore = {
    async byHandle(handle) {
      return rows.get(handle) ?? null
    },
    async byUser(userId) {
      return [...rows.values()].find((r) => r.userId === userId) ?? null
    },
    async save(userId, snapshot) {
      const holder = rows.get(snapshot.handle)
      if (holder && holder.userId !== userId) return "taken"
      const mine = [...rows.values()].find((r) => r.userId === userId)
      if (mine) rows.delete(mine.handle)
      rows.set(snapshot.handle, { handle: snapshot.handle, userId, snapshot, onWall: snapshot.onWall, hidden: mine?.hidden ?? false })
      return "saved"
    },
    async remove(userId) {
      const mine = [...rows.values()].find((r) => r.userId === userId)
      return mine ? rows.delete(mine.handle) : false
    },
    async setHidden(handle, hidden) {
      const row = rows.get(handle)
      if (row) row.hidden = hidden
      return Boolean(row)
    },
  }
  return { rows, store }
}

const INDEX_HTML = `<!doctype html><html><head><title>Becoming - Cognitive Journal</title><meta property="og:title" content="Becoming - Cognitive Journal" /></head><body><div id="root"></div></body></html>`
const NOW = new Date("2026-12-06T08:00:00.000Z")

let memory = memoryStore()
let logs: string[] = []
let clock = NOW
let server: Server
let base = ""

function start(reportLimit = 3) {
  const app = express()
  app.use(express.json({ limit: "10mb" }))
  // Late-bound, so each test gets an empty store without restarting the server.
  const store: PublicProfileStore = {
    byHandle: (h) => memory.store.byHandle(h),
    byUser: (u) => memory.store.byUser(u),
    save: (u, s) => memory.store.save(u, s),
    remove: (u) => memory.store.remove(u),
    setHidden: (h, hidden) => memory.store.setHidden(h, hidden),
  }
  mountPublicProfile(app, {
    store,
    signedIn: requireUser(undefined, { verify, mode: () => "enforce" }),
    admin: requireAdmin(() => "s3cret"),
    indexHtml: async () => INDEX_HTML,
    siteOrigin: () => "https://becoming.test",
    now: () => clock,
    log: (line) => logs.push(line),
    reportLimit,
  })
  // What the real server does for every other page.
  app.get("*", (_req, res) => res.send(INDEX_HTML))
  return app.listen(0)
}

test.beforeAll(() => {
  server = start()
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
test.afterAll(() => {
  server.close()
})
test.beforeEach(() => {
  memory = memoryStore()
  logs = []
  clock = NOW
})

const bearer = (uid: string) => ({ Authorization: `Bearer token-for-${uid}` })
const call = (url: string, init: RequestInit = {}) => fetch(base + url, init)
const put = (uid: string | null, body: unknown, raw = false) =>
  call("/api/public-profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(uid ? bearer(uid) : {}) },
    body: raw ? (body as string) : JSON.stringify(body),
  })

function snapshot(handle: string, over: Partial<PublicSnapshot> = {}): PublicSnapshot {
  return {
    v: 1,
    handle,
    show: { garden: true, colours: false, stage: true, badges: true, streak: true },
    onWall: false,
    weeks: [
      { start: "2026-11-23", petals: 3 },
      { start: "2026-11-30", petals: 5 },
    ],
    stage: "caterpillar",
    badges: ["first-entry", "streak-7"],
    streak: 9,
    since: "2026-11",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...over,
  }
}

test.describe("the route module cannot reach the journal", () => {
  const read = (file: string) => readFileSync(path.join(process.cwd(), "server", file), "utf8")
  const importsOf = (source: string) => [...source.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1])

  test("its store has five methods, none of them about entries", () => {
    const { store } = memoryStore()
    expect(Object.keys(store).sort()).toEqual(["byHandle", "byUser", "remove", "save", "setHidden"])
    const declared = /export interface PublicProfileStore \{([\s\S]*?)\n\}/.exec(read("routes/publicProfile.ts"))![1]
    const methods = [...declared.matchAll(/^\s{2}(\w+)\(/gm)].map((m) => m[1]).sort()
    expect(methods).toEqual(["byHandle", "byUser", "remove", "save", "setHidden"])
    expect(declared).not.toMatch(/entr|journal|text/i)
  })

  test("the routes import no database or entries code", () => {
    expect(importsOf(read("routes/publicProfile.ts")).sort()).toEqual(["../lib/auth", "../lib/publicCard", "../lib/publicSnapshot", "express"])
    expect(importsOf(read("lib/publicCard.ts"))).toEqual(["./publicSnapshot"])
    expect(importsOf(read("lib/publicSnapshot.ts"))).toEqual([])
  })

  test("the Postgres store touches the public_profiles table only", () => {
    const source = read("lib/publicProfileStore.ts").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
    expect(source).toMatch(/import \{ publicProfiles \} from "\.\.\/db\/drizzle-schema"/)
    expect(source).not.toMatch(/schema\.|entries|users|sql`/)
  })
})

test.describe("PUT /api/public-profile", () => {
  test("needs a sign-in", async () => {
    expect((await put(null, snapshot("quiet-river"))).status).toBe(401)
    const forged = await call("/api/public-profile", { method: "PUT", headers: { Authorization: "Bearer made-up", "Content-Type": "application/json" }, body: "{}" })
    expect(forged.status).toBe(401)
    const header = await call("/api/public-profile", { method: "PUT", headers: { "X-Firebase-UID": "alice", "Content-Type": "application/json" }, body: JSON.stringify(snapshot("quiet-river")) })
    expect(header.status).toBe(401)
    expect(memory.rows.size).toBe(0)
  })

  test("stores the snapshot for the caller, stamped with the server's time", async () => {
    const res = await put("alice", snapshot("quiet-river"))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.snapshot).toEqual({ ...snapshot("quiet-river"), updatedAt: NOW.toISOString() })
    expect(memory.rows.get("quiet-river")).toMatchObject({ userId: "alice", onWall: false, hidden: false })
  })

  test("refuses a handle that belongs to someone else", async () => {
    await put("alice", snapshot("quiet-river"))
    const res = await put("mallory", snapshot("quiet-river", { streak: 99 }))
    expect(res.status).toBe(409)
    expect((await res.json()).code).toBe("handle-taken")
    expect(memory.rows.get("quiet-river")!.userId).toBe("alice")
    expect(memory.rows.get("quiet-river")!.snapshot.streak).toBe(9)
    expect(memory.rows.size).toBe(1)
  })

  test("one page per person: a new handle renames it and frees the old one", async () => {
    await put("alice", snapshot("quiet-river"))
    expect((await put("alice", snapshot("slow-stream"))).status).toBe(200)
    expect([...memory.rows.keys()]).toEqual(["slow-stream"])
    expect((await call("/api/public/quiet-river")).status).toBe(404)
    expect((await put("bob", snapshot("quiet-river"))).status).toBe(200)
  })

  test("refuses unknown keys, and stores nothing", async () => {
    for (const extra of [{ bio: "hello there" }, { entries: [{ text: "a private entry" }] }, { text: "a private entry" }, { email: "a@b.c" }]) {
      const res = await put("alice", { ...snapshot("quiet-river"), ...extra })
      expect(res.status, JSON.stringify(extra)).toBe(400)
      expect((await res.json()).code).toBe("invalid")
    }
    const nested = snapshot("quiet-river") as unknown as { weeks: Record<string, unknown>[] }
    nested.weeks[0].note = "a hard week"
    expect((await put("alice", nested)).status).toBe(400)
    expect(memory.rows.size).toBe(0)
  })

  test("refuses free text in any string field", async () => {
    expect((await put("alice", snapshot("quiet-river", { stage: "I had a terrible Tuesday" as never }))).status).toBe(400)
    expect((await put("alice", snapshot("quiet-river", { badges: ["first-entry", "my diary"] as never }))).status).toBe(400)
    expect((await put("alice", snapshot("quiet-river", { since: "last winter, after the breakup" }))).status).toBe(400)
    expect((await put("alice", snapshot("quiet-river", { weeks: [{ start: "2026-12-01", petals: 1 }] }))).status).toBe(400)
    expect(memory.rows.size).toBe(0)
  })

  test("refuses bad and blocked handles", async () => {
    for (const handle of ["Quiet River", "ab", "a_b_c", "<script>"]) {
      const res = await put("alice", snapshot(handle))
      expect(res.status, handle).toBe(400)
      expect((await res.json()).code).toBe("handle-invalid")
    }
    for (const handle of ["admin", "becoming", "fuck-this"]) {
      const res = await put("alice", snapshot(handle))
      expect(res.status, handle).toBe(400)
      expect((await res.json()).code).toBe("handle-blocked")
    }
    expect(memory.rows.size).toBe(0)
  })

  test("refuses oversize arrays and payloads over a few KB", async () => {
    const manyWeeks = Array.from({ length: 13 }, (_, i) => ({ start: new Date(Date.UTC(2026, 7, 3 + i * 7)).toISOString().slice(0, 10), petals: 1 }))
    expect((await put("alice", snapshot("quiet-river", { weeks: manyWeeks }))).status).toBe(400)
    const big = await put("alice", { ...snapshot("quiet-river"), padding: "x".repeat(9000) })
    expect(big.status).toBe(413)
    expect((await big.json()).code).toBe("too-large")
    expect((await put("alice", "[1,2,3]", true)).status).toBe(400)
    expect(memory.rows.size).toBe(0)
  })

  test("the largest honest snapshot fits", async () => {
    const weeks = Array.from({ length: 12 }, (_, i) => ({
      start: new Date(Date.UTC(2026, 8, 14 + i * 7)).toISOString().slice(0, 10),
      petals: 34,
      tones: Array(34).fill("negative") as "negative"[],
    }))
    const full = snapshot("x".repeat(24), {
      show: { garden: true, colours: true, stage: true, badges: true, streak: true },
      weeks,
      badges: ["first-entry", "streak-7", "streak-14", "streak-30", "entries-25", "entries-100", "weeks-4", "stage-deep", "stage-core", "stage-whole", "first-share", "first-invite"],
    })
    expect((await put("alice", full)).status).toBe(200)
  })
})

test.describe("GET /api/public-profile (the owner's own copy)", () => {
  test("needs a sign-in and returns only the caller's page", async () => {
    await put("alice", snapshot("quiet-river"))
    expect((await call("/api/public-profile")).status).toBe(401)
    const mine = await (await call("/api/public-profile", { headers: bearer("alice") })).json()
    expect(mine.snapshot.handle).toBe("quiet-river")
    expect(mine.hidden).toBe(false)
    const theirs = await (await call("/api/public-profile", { headers: bearer("bob") })).json()
    expect(theirs).toEqual({ success: true, snapshot: null, hidden: false })
  })
})

test.describe("DELETE /api/public-profile", () => {
  test("needs a sign-in", async () => {
    await put("alice", snapshot("quiet-river"))
    expect((await call("/api/public-profile", { method: "DELETE" })).status).toBe(401)
    expect(memory.rows.size).toBe(1)
  })

  test("removes the caller's page at once, and nobody else's", async () => {
    await put("alice", snapshot("quiet-river"))
    await put("bob", snapshot("slow-stream"))
    const res = await call("/api/public-profile", { method: "DELETE", headers: bearer("alice") })
    expect(await res.json()).toEqual({ success: true, removed: true })
    expect((await call("/api/public/quiet-river")).status).toBe(404)
    expect((await call("/api/public/quiet-river/card.svg")).status).toBe(404)
    expect((await call("/u/quiet-river")).status).toBe(404)
    expect((await call("/api/public/slow-stream")).status).toBe(200)
    const again = await call("/api/public-profile", { method: "DELETE", headers: bearer("alice") })
    expect(await again.json()).toEqual({ success: true, removed: false })
  })
})

test.describe("GET /api/public/:handle", () => {
  test("returns exactly the stored snapshot, to anyone, cached for a minute", async () => {
    await put("alice", snapshot("quiet-river"))
    const res = await call("/api/public/quiet-river")
    expect(res.status).toBe(200)
    expect(res.headers.get("cache-control")).toBe("public, max-age=60")
    const body = await res.json()
    expect(body).toEqual({ success: true, snapshot: memory.rows.get("quiet-river")!.snapshot })
    expect(JSON.stringify(body)).not.toContain("alice")
  })

  test("404 for a missing, malformed or hidden page, never cached", async () => {
    await put("alice", snapshot("quiet-river"))
    for (const handle of ["nobody-here", "Quiet-River", "a", "%3Cscript%3E"]) {
      const res = await call(`/api/public/${handle}`)
      expect(res.status, handle).toBe(404)
      expect(res.headers.get("cache-control")).toBe("no-store")
    }
    memory.rows.get("quiet-river")!.hidden = true
    expect((await call("/api/public/quiet-river")).status).toBe(404)
  })
})

test.describe("GET /api/public/handle/:handle/available", () => {
  test("says free, taken, blocked or invalid", async () => {
    await put("alice", snapshot("quiet-river"))
    const ask = async (h: string) => (await call(`/api/public/handle/${h}/available`)).json()
    expect(await ask("slow-stream")).toEqual({ success: true, available: true })
    expect(await ask("quiet-river")).toEqual({ success: true, available: false, reason: "taken" })
    expect(await ask("admin")).toEqual({ success: true, available: false, reason: "blocked" })
    expect(await ask("No")).toEqual({ success: true, available: false, reason: "invalid" })
  })

  test("a hidden page still holds its handle", async () => {
    await put("alice", snapshot("quiet-river"))
    memory.rows.get("quiet-river")!.hidden = true
    expect((await (await call("/api/public/handle/quiet-river/available")).json()).available).toBe(false)
  })
})

test.describe("POST /api/public/:handle/report", () => {
  test("logs a line and a count, stores nothing, and is rate limited", async () => {
    await put("alice", snapshot("quiet-river"))
    const before = JSON.stringify([...memory.rows])
    const report = () => call("/api/public/quiet-river/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ why: "MARKER reason" }) })
    expect((await report()).status).toBe(202)
    expect((await report()).status).toBe(202)
    expect((await report()).status).toBe(202)
    expect((await report()).status).toBe(429)
    expect(logs).toEqual([
      "[PublicProfile] report handle=quiet-river count=1",
      "[PublicProfile] report handle=quiet-river count=2",
      "[PublicProfile] report handle=quiet-river count=3",
    ])
    expect(JSON.stringify([...memory.rows])).toBe(before)
    clock = new Date(NOW.getTime() + 61 * 60_000)
    expect((await report()).status).toBe(202)
  })

  test("answers the same for a page that does not exist, without logging", async () => {
    clock = new Date(NOW.getTime() + 3 * 3_600_000)
    expect((await call("/api/public/nobody-here/report", { method: "POST" })).status).toBe(202)
    expect((await call("/api/public/Not%20A%20Handle/report", { method: "POST" })).status).toBe(404)
    expect(logs).toEqual([])
  })
})

test.describe("POST /api/admin/public/:handle/hide", () => {
  test("is hidden without the admin secret", async () => {
    await put("alice", snapshot("quiet-river"))
    expect((await call("/api/admin/public/quiet-river/hide", { method: "POST" })).status).toBe(404)
    expect((await call("/api/admin/public/quiet-river/hide", { method: "POST", headers: bearer("alice") })).status).toBe(404)
    expect((await call("/api/admin/public/quiet-river/hide", { method: "POST", headers: { "X-Admin-Secret": "wrong" } })).status).toBe(404)
    expect((await call("/api/public/quiet-river")).status).toBe(200)
  })

  test("hides the page everywhere; the owner is told and cannot undo it by republishing or renaming", async () => {
    await put("alice", snapshot("quiet-river"))
    const admin = { "X-Admin-Secret": "s3cret", "Content-Type": "application/json" }
    const res = await call("/api/admin/public/quiet-river/hide", { method: "POST", headers: admin })
    expect(await res.json()).toEqual({ success: true, handle: "quiet-river", hidden: true })
    expect((await call("/api/public/quiet-river")).status).toBe(404)
    expect((await call("/api/public/quiet-river/card.svg")).status).toBe(404)
    const page = await call("/u/quiet-river")
    expect(page.status).toBe(404)
    expect(await page.text()).toBe(INDEX_HTML)

    expect((await (await call("/api/public-profile", { headers: bearer("alice") })).json()).hidden).toBe(true)
    expect((await (await put("alice", snapshot("quiet-river"))).json()).hidden).toBe(true)
    await put("alice", snapshot("slow-stream"))
    expect((await call("/api/public/slow-stream")).status).toBe(404)

    const undo = await call("/api/admin/public/slow-stream/hide", { method: "POST", headers: admin, body: JSON.stringify({ hidden: false }) })
    expect((await undo.json()).hidden).toBe(false)
    expect((await call("/api/public/slow-stream")).status).toBe(200)
    expect((await call("/api/admin/public/nobody-here/hide", { method: "POST", headers: admin })).status).toBe(404)
  })
})

test.describe("link previews", () => {
  test("GET /u/:handle is the app's page with this snapshot's tags", async () => {
    await put("alice", snapshot("quiet-river"))
    const res = await call("/u/quiet-river")
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toContain("text/html")
    const html = await res.text()
    expect(html).toContain("<title>quiet-river on Becoming</title>")
    expect(html).toContain('<meta property="og:title" content="quiet-river on Becoming" />')
    expect(html).toContain('<meta property="og:description" content="Writing since November 2026 · 2-week garden · Deep stage · 2 badges · 9-day streak" />')
    expect(html).toContain('<meta property="og:image" content="https://becoming.test/api/public/quiet-river/card.svg" />')
    expect(html).toContain('<meta name="twitter:image" content="https://becoming.test/api/public/quiet-river/card.svg" />')
    expect(html).not.toContain("Becoming - Cognitive Journal")
    expect(html).toContain('<div id="root"></div>')
  })

  test("the description only names what is switched on", async () => {
    await put("alice", snapshot("quiet-river", { show: { garden: false, colours: false, stage: false, badges: false, streak: false }, weeks: undefined, stage: undefined, badges: undefined, streak: undefined }))
    const html = await (await call("/u/quiet-river")).text()
    expect(html).toContain('<meta property="og:description" content="Writing since November 2026" />')
  })

  test("a missing page or a hostile address gets the plain app with nothing injected", async () => {
    for (const address of ["/u/nobody-here", "/u/%22%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E", "/u/Quiet-River"]) {
      const res = await call(address)
      expect(res.status, address).toBe(404)
      expect(await res.text()).toBe(INDEX_HTML)
    }
  })

  test("escapes whatever the store holds, even a row that could never have been saved through the API", async () => {
    const evil = `x"><script>alert(1)</script>`
    memory.rows.set("quiet-river", { handle: "quiet-river", userId: "alice", snapshot: snapshot(evil, { since: "2026-11" }), onWall: false, hidden: false })
    const html = await (await call("/u/quiet-river")).text()
    expect(html).not.toContain("<script>alert(1)</script>")
    expect(html).toContain("x&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; on Becoming")
    const svg = await (await call("/api/public/quiet-river/card.svg")).text()
    expect(svg).not.toContain("<script>")
  })

  test("GET /api/public/:handle/card.svg draws the garden as an inert SVG", async () => {
    await put("alice", snapshot("quiet-river"))
    const res = await call("/api/public/quiet-river/card.svg")
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8")
    expect(res.headers.get("cache-control")).toBe("public, max-age=60")
    expect(res.headers.get("x-content-type-options")).toBe("nosniff")
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'")
    const svg = await res.text()
    expect(svg.startsWith("<svg")).toBe(true)
    expect(svg).toContain(">quiet-river</text>")
    expect(svg.match(/<g transform="translate/g)).toHaveLength(2)
  })
})
