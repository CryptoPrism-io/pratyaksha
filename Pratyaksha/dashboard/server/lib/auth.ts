// Who is calling: a Firebase ID token, checked on the server, is the only proof of identity.
import type { Request, RequestHandler, Response } from "express"
import admin from "firebase-admin"

/**
 * "enforce": only a verified token counts.
 * "migrate": a request without a token may still name its user the old way (an unsigned header or
 * body field), so tabs opened before tokens were sent keep working until they reload. Anyone who
 * knows a user id can act as that user in this mode, so it needs AUTH_MIGRATE_UNTIL (an ISO date
 * or time) and turns itself off at that moment, even if nobody changes AUTH_MODE back.
 */
export type AuthMode = "enforce" | "migrate"

export function authMode(now: Date = new Date()): AuthMode {
  if (process.env.AUTH_MODE !== "migrate") return "enforce"
  const until = Date.parse(process.env.AUTH_MIGRATE_UNTIL ?? "")
  return Number.isFinite(until) && now.getTime() < until ? "migrate" : "enforce"
}

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "pratyaksha-3f089"

/** One Firebase Admin app for token checks and push messages. Token checks need only the project id. */
export function firebaseAdmin(): admin.app.App {
  if (admin.apps.length > 0 && admin.apps[0]) return admin.apps[0]
  try {
    return admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: PROJECT_ID })
  } catch {
    return admin.initializeApp({ projectId: PROJECT_ID })
  }
}

/** Returns the uid inside a valid token; throws for an expired, forged or foreign-project token. */
export type VerifyToken = (token: string) => Promise<string>

const verifyFirebaseToken: VerifyToken = async (token) => (await firebaseAdmin().auth().verifyIdToken(token)).uid

/** Where a route used to read the caller's id before tokens. Only trusted in migrate mode. */
export type ClaimedUid = (req: Request) => string | undefined

export const claimedFromHeader: ClaimedUid = (req) => req.header("x-firebase-uid") || undefined
export const claimedFromBody =
  (key: string): ClaimedUid =>
  (req) => {
    const value = (req.body as Record<string, unknown> | undefined)?.[key]
    return typeof value === "string" && value ? value : undefined
  }
export const claimedFromParam =
  (key: string): ClaimedUid =>
  (req) =>
    req.params[key] || undefined
export const claimedFromAny =
  (...sources: ClaimedUid[]): ClaimedUid =>
  (req) => {
    for (const source of sources) {
      const uid = source(req)
      if (uid) return uid
    }
    return undefined
  }

function bearerToken(req: Request): string | undefined {
  const header = req.header("authorization")
  if (!header?.startsWith("Bearer ")) return undefined
  return header.slice("Bearer ".length).trim() || undefined
}

/** Firebase Admin reports a bad, expired or revoked token with an auth/... code. */
function isTokenRejection(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code !== "string" || code.startsWith("auth/")
}

const migrateWarnings = new Set<string>()

/**
 * Lets the request through only for a known caller, whose uid is then in res.locals.uid.
 * A token that names a different user than the request does (header, body or path) is refused.
 */
export function requireUser(
  claimed: ClaimedUid = () => undefined,
  options: { verify?: VerifyToken; mode?: () => AuthMode } = {}
): RequestHandler {
  const verify = options.verify ?? verifyFirebaseToken
  const mode = options.mode ?? authMode
  return async (req, res, next) => {
    const claimedUid = claimed(req)
    const token = bearerToken(req)

    if (token) {
      let uid: string
      try {
        uid = await verify(token)
      } catch (error) {
        if (isTokenRejection(error)) {
          return res.status(401).json({ success: false, error: "Your sign-in has expired. Sign in again." })
        }
        // Not the person's fault (Firebase Admin misconfigured, Google keys unreachable): say so,
        // rather than telling everyone their sign-in expired.
        console.error("[Auth] Could not check a sign-in token:", error)
        return res.status(503).json({ success: false, error: "Could not check your sign-in. Try again shortly." })
      }
      if (claimedUid && claimedUid !== uid) {
        return res.status(403).json({ success: false, error: "That belongs to another account." })
      }
      res.locals.uid = uid
      return next()
    }

    if (mode() === "migrate" && claimedUid) {
      const route = `${req.method} ${req.baseUrl}${req.route?.path ?? req.path}`
      if (!migrateWarnings.has(route)) {
        migrateWarnings.add(route)
        console.warn(`[Auth] Accepted an unsigned user id on ${route} (AUTH_MODE=migrate)`)
      }
      res.locals.uid = claimedUid
      return next()
    }

    return res.status(401).json({ success: false, error: "Sign in to continue." })
  }
}

/** The caller's uid, set by requireUser. */
export function uidOf(res: Response): string {
  const uid = res.locals.uid
  if (typeof uid !== "string" || !uid) throw new Error("requireUser must run before this handler")
  return uid
}

/**
 * Operator-only routes (debug, test users, backfills, cache). They answer 404 unless the request
 * carries X-Admin-Secret equal to ADMIN_SECRET, and stay hidden entirely when ADMIN_SECRET is unset.
 */
export function requireAdmin(secret: () => string | undefined = () => process.env.ADMIN_SECRET): RequestHandler {
  return (req, res, next) => {
    const expected = secret()
    if (!expected || req.header("x-admin-secret") !== expected) {
      return res.status(404).json({ success: false, error: "Not found" })
    }
    return next()
  }
}
