import { test, expect } from "@playwright/test"
import express from "express"
import type { AddressInfo } from "node:net"
import type { Server } from "node:http"
import {
  authMode,
  claimedFromBody,
  claimedFromHeader,
  claimedFromParam,
  requireAdmin,
  requireUser,
  uidOf,
  type AuthMode,
} from "../../server/lib/auth"

// Tokens in these tests are "token-for-<uid>"; anything else is treated as forged.
const verify = async (token: string) => {
  if (!token.startsWith("token-for-")) throw new Error("bad token")
  return token.slice("token-for-".length)
}

let mode: AuthMode = "enforce"
let server: Server
let base = ""

test.beforeAll(async () => {
  const app = express()
  app.use(express.json())
  const opts = { verify, mode: () => mode }
  const whoAmI = (_req: express.Request, res: express.Response) => res.json({ uid: uidOf(res) })
  app.get("/entries", requireUser(claimedFromHeader, opts), whoAmI)
  const brokenVerifier = async () => {
    throw Object.assign(new Error("metadata server unreachable"), { code: "app/network-error" })
  }
  app.get("/broken", requireUser(claimedFromHeader, { verify: brokenVerifier, mode: () => mode }), whoAmI)
  app.post("/entry", requireUser(claimedFromBody("userId"), opts), whoAmI)
  app.get("/profile/:uid", requireUser(claimedFromParam("uid"), opts), whoAmI)
  app.get("/admin", requireAdmin(() => "s3cret"), (_req, res) => res.json({ ok: true }))
  app.get("/admin-unset", requireAdmin(() => undefined), (_req, res) => res.json({ ok: true }))
  server = app.listen(0)
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

test.afterAll(() => {
  server.close()
})

test.beforeEach(() => {
  mode = "enforce"
})

const call = (path: string, init: RequestInit = {}) => fetch(base + path, init)
const bearer = (uid: string) => ({ Authorization: `Bearer token-for-${uid}` })

test.describe("requireUser", () => {
  test("a valid token identifies the caller", async () => {
    const res = await call("/entries", { headers: bearer("alice") })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ uid: "alice" })
  })

  test("a forged or expired token is refused", async () => {
    const res = await call("/entries", { headers: { Authorization: "Bearer made-up" } })
    expect(res.status).toBe(401)
  })

  test("the unsigned header alone is refused when enforcing", async () => {
    const res = await call("/entries", { headers: { "X-Firebase-UID": "alice" } })
    expect(res.status).toBe(401)
  })

  test("no identity at all is refused", async () => {
    expect((await call("/entries")).status).toBe(401)
  })

  test("a token cannot be used to act as someone named in the header", async () => {
    const res = await call("/entries", { headers: { ...bearer("mallory"), "X-Firebase-UID": "alice" } })
    expect(res.status).toBe(403)
  })

  test("a token cannot read another user's profile by changing the path", async () => {
    expect((await call("/profile/alice", { headers: bearer("mallory") })).status).toBe(403)
    expect((await call("/profile/alice", { headers: bearer("alice") })).status).toBe(200)
  })

  test("a token cannot save into another account by naming it in the body", async () => {
    const res = await call("/entry", {
      method: "POST",
      headers: { ...bearer("mallory"), "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "alice", text: "hi" }),
    })
    expect(res.status).toBe(403)
  })

  test("the caller comes from the token even when the body names nobody", async () => {
    const res = await call("/entry", {
      method: "POST",
      headers: { ...bearer("alice"), "Content-Type": "application/json" },
      body: JSON.stringify({ text: "hi" }),
    })
    expect(await res.json()).toEqual({ uid: "alice" })
  })

  test("migrate mode still accepts the old unsigned id, but never overrides a token", async () => {
    mode = "migrate"
    const old = await call("/entries", { headers: { "X-Firebase-UID": "alice" } })
    expect(await old.json()).toEqual({ uid: "alice" })
    expect((await call("/entries", { headers: { ...bearer("mallory"), "X-Firebase-UID": "alice" } })).status).toBe(403)
    expect((await call("/entries")).status).toBe(401)
  })
})

test.describe("token checks that fail for reasons other than the token", () => {
  test("answer 503, not a false sign-in expired", async () => {
    expect((await call("/broken", { headers: bearer("alice") })).status).toBe(503)
  })
})

test.describe("authMode", () => {
  const saved = { mode: process.env.AUTH_MODE, until: process.env.AUTH_MIGRATE_UNTIL }
  test.afterEach(() => {
    process.env.AUTH_MODE = saved.mode
    process.env.AUTH_MIGRATE_UNTIL = saved.until
    if (saved.mode === undefined) delete process.env.AUTH_MODE
    if (saved.until === undefined) delete process.env.AUTH_MIGRATE_UNTIL
  })

  test("enforces unless migrate is asked for", () => {
    delete process.env.AUTH_MODE
    expect(authMode()).toBe("enforce")
  })

  test("migrate needs a deadline and ends at it", () => {
    process.env.AUTH_MODE = "migrate"
    delete process.env.AUTH_MIGRATE_UNTIL
    expect(authMode()).toBe("enforce")
    process.env.AUTH_MIGRATE_UNTIL = "2026-12-05T00:00:00Z"
    expect(authMode(new Date("2026-12-04T23:59:00Z"))).toBe("migrate")
    expect(authMode(new Date("2026-12-05T00:00:00Z"))).toBe("enforce")
    process.env.AUTH_MIGRATE_UNTIL = "not a date"
    expect(authMode(new Date("2026-12-04T00:00:00Z"))).toBe("enforce")
  })
})

test.describe("requireAdmin", () => {
  test("hidden without the secret, open with it", async () => {
    expect((await call("/admin")).status).toBe(404)
    expect((await call("/admin", { headers: { "X-Admin-Secret": "wrong" } })).status).toBe(404)
    expect((await call("/admin", { headers: { "X-Admin-Secret": "s3cret" } })).status).toBe(200)
  })

  test("hidden entirely when no secret is configured", async () => {
    expect((await call("/admin-unset", { headers: { "X-Admin-Secret": "" } })).status).toBe(404)
  })
})
