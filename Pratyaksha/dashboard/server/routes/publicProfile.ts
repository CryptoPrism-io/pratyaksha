/**
 * The public page (/u/<handle>): one stored snapshot per person, built and chosen on their device.
 *
 * This module never reads a journal. It imports no database code and no entries code: everything it
 * can reach goes through PublicProfileStore below, which has no way to ask for an entry. The store
 * is passed in, so tests run every route against an in-memory one.
 */
import type { Express, Request, RequestHandler, Response } from "express"
import { uidOf } from "../lib/auth"
import { MAX_SNAPSHOT_BYTES, checkSnapshot, handleProblem, type PublicSnapshot } from "../lib/publicSnapshot"
import { cardSvg, previewHtml } from "../lib/publicCard"

export interface PublicProfileRow {
  handle: string
  userId: string
  snapshot: PublicSnapshot
  onWall: boolean
  hidden: boolean
}

/** Everything the public-page routes may do with storage. Deliberately nothing about entries. */
export interface PublicProfileStore {
  byHandle(handle: string): Promise<PublicProfileRow | null>
  byUser(userId: string): Promise<PublicProfileRow | null>
  /** Creates the person's page or replaces it (a new handle renames it). "taken" when the handle is someone else's. */
  save(userId: string, snapshot: PublicSnapshot): Promise<"saved" | "taken">
  remove(userId: string): Promise<boolean>
  setHidden(handle: string, hidden: boolean): Promise<boolean>
}

export interface PublicProfileOptions {
  store: PublicProfileStore
  /** requireUser(...) from lib/auth. */
  signedIn: RequestHandler
  /** requireAdmin(...) from lib/auth. */
  admin: RequestHandler
  /** The built index.html, for link previews. Rejects where there is no build (local dev). */
  indexHtml?: () => Promise<string>
  /** The site's public address, e.g. https://example.com. Falls back to the request's own host. */
  siteOrigin?: () => string | undefined
  now?: () => Date
  log?: (line: string) => void
  /** Reports allowed per caller per hour. */
  reportLimit?: number
}

const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000

/** A fixed-window counter per key, in memory. Good for one server; it forgets on restart. */
function limiter(max: number, windowMs: number, now: () => Date) {
  const hits = new Map<string, { count: number; resetAt: number }>()
  return (key: string): boolean => {
    const t = now().getTime()
    if (hits.size > 20_000) for (const [k, v] of hits) if (v.resetAt <= t) hits.delete(k)
    const hit = hits.get(key)
    if (!hit || hit.resetAt <= t) {
      hits.set(key, { count: 1, resetAt: t + windowMs })
      return true
    }
    hit.count++
    return hit.count <= max
  }
}

const caller = (req: Request) => req.ip || req.socket.remoteAddress || "unknown"

/** The address previews should point at: the configured one, else the request's host if it looks like a host. */
function originOf(req: Request, configured: string | undefined): string {
  if (configured && /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(configured)) return configured
  const host = req.get("host") ?? ""
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `${req.protocol}://${host}` : ""
}

const notFound = (res: Response) => res.status(404).set("Cache-Control", "no-store").json({ success: false, error: "There is no public page here." })

export function mountPublicProfile(app: Express, options: PublicProfileOptions): void {
  const { store, signedIn, admin } = options
  const now = options.now ?? (() => new Date())
  const log = options.log ?? ((line: string) => console.log(line))
  const allowReport = limiter(options.reportLimit ?? 5, HOUR_MS, now)
  const allowLookup = limiter(120, MINUTE_MS, now)
  const reportCounts = new Map<string, number>()

  /** A page the public may see: it exists and has not been hidden. */
  const visible = async (handle: string): Promise<PublicProfileRow | null> => {
    if (handleProblem(handle) === "invalid") return null
    const row = await store.byHandle(handle)
    return row && !row.hidden ? row : null
  }

  const guard =
    (handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
    (req, res) => {
      handler(req, res).catch((error) => {
        console.error("[PublicProfile]", error)
        if (!res.headersSent) res.status(500).json({ success: false, error: "Something went wrong. Try again shortly." })
      })
    }

  app.get(
    "/api/public/handle/:handle/available",
    guard(async (req, res) => {
      res.set("Cache-Control", "no-store")
      if (!allowLookup(caller(req))) return res.status(429).json({ success: false, error: "Too many checks. Wait a minute." })
      const handle = req.params.handle
      const problem = handleProblem(handle)
      if (problem) return res.json({ success: true, available: false, reason: problem })
      const taken = await store.byHandle(handle)
      return res.json(taken ? { success: true, available: false, reason: "taken" } : { success: true, available: true })
    }),
  )

  // The owner's own page, so Profile knows whether it is on (and whether it has been hidden).
  app.get(
    "/api/public-profile",
    signedIn,
    guard(async (_req, res) => {
      res.set("Cache-Control", "no-store")
      const row = await store.byUser(uidOf(res))
      return res.json({ success: true, snapshot: row?.snapshot ?? null, hidden: row?.hidden ?? false })
    }),
  )

  app.put(
    "/api/public-profile",
    signedIn,
    guard(async (req, res) => {
      const uid = uidOf(res)
      if (Buffer.byteLength(JSON.stringify(req.body ?? null), "utf8") > MAX_SNAPSHOT_BYTES) {
        return res.status(413).json({ success: false, code: "too-large", error: "That page is too large to publish." })
      }
      const checked = checkSnapshot(req.body)
      if (!checked.ok) return res.status(400).json({ success: false, code: checked.code, error: checked.error })
      // The time is the server's: a client cannot back-date or forward-date its page.
      const snapshot: PublicSnapshot = { ...checked.snapshot, updatedAt: now().toISOString() }
      const owner = await store.byHandle(snapshot.handle)
      if (owner && owner.userId !== uid) {
        return res.status(409).json({ success: false, code: "handle-taken", error: "That handle is taken. Try another." })
      }
      if ((await store.save(uid, snapshot)) === "taken") {
        return res.status(409).json({ success: false, code: "handle-taken", error: "That handle is taken. Try another." })
      }
      const saved = await store.byUser(uid)
      return res.json({ success: true, snapshot, hidden: saved?.hidden ?? false })
    }),
  )

  app.delete(
    "/api/public-profile",
    signedIn,
    guard(async (_req, res) => {
      const removed = await store.remove(uidOf(res))
      return res.json({ success: true, removed })
    }),
  )

  app.get(
    "/api/public/:handle/card.svg",
    guard(async (req, res) => {
      const row = await visible(req.params.handle)
      if (!row) return notFound(res)
      return res
        .status(200)
        .set({ "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" })
        .send(cardSvg(row.snapshot))
    }),
  )

  app.get(
    "/api/public/:handle",
    guard(async (req, res) => {
      const row = await visible(req.params.handle)
      if (!row) return notFound(res)
      return res.set("Cache-Control", "public, max-age=60").json({ success: true, snapshot: row.snapshot })
    }),
  )

  // Stores nothing about the reporter and nothing in the database: one log line and a running count.
  app.post(
    "/api/public/:handle/report",
    guard(async (req, res) => {
      const handle = req.params.handle
      if (handleProblem(handle) === "invalid") return notFound(res)
      if (!allowReport(caller(req))) return res.status(429).json({ success: false, error: "Thanks, we have your reports. Try again later." })
      if (await store.byHandle(handle)) {
        const count = (reportCounts.get(handle) ?? 0) + 1
        if (reportCounts.size > 5_000 && !reportCounts.has(handle)) reportCounts.clear()
        reportCounts.set(handle, count)
        log(`[PublicProfile] report handle=${handle} count=${count}`)
      }
      // The same answer whether or not the page exists, so reports cannot be used to probe.
      return res.status(202).json({ success: true })
    }),
  )

  app.post(
    "/api/admin/public/:handle/hide",
    admin,
    guard(async (req, res) => {
      const hidden = (req.body as { hidden?: unknown } | undefined)?.hidden !== false
      const changed = await store.setHidden(req.params.handle, hidden)
      if (!changed) return res.status(404).json({ success: false, error: "Not found" })
      log(`[PublicProfile] admin ${hidden ? "hid" : "unhid"} handle=${req.params.handle}`)
      return res.json({ success: true, handle: req.params.handle, hidden })
    }),
  )

  // The page itself, for link previews: the app's index.html with tags describing this snapshot.
  // A missing, hidden or invalid handle gets the untouched app (which says so kindly) with a 404.
  const indexHtml = options.indexHtml
  if (indexHtml) {
    app.get("/u/:handle", (req, res, next) => {
      void (async () => {
        let html: string
        try {
          html = await indexHtml()
        } catch {
          return next()
        }
        try {
          const row = await visible(req.params.handle)
          res.set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": row ? "public, max-age=60" : "no-store" })
          if (!row) return res.status(404).send(html)
          return res.send(previewHtml(html, row.snapshot, originOf(req, options.siteOrigin?.())))
        } catch (error) {
          console.error("[PublicProfile] preview", error)
          return res.set("Cache-Control", "no-store").send(html)
        }
      })()
    })
  }
}
