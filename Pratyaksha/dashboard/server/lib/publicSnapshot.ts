/**
 * The public snapshot: the whole of what a public page may know about someone. The person's own
 * app builds it; this file is the gate it has to pass before it is stored. It is an allow-list:
 * every key, every string and every number is named here, and anything else is refused, so entry
 * text cannot be smuggled in even by a client that tries.
 *
 * The shapes mirror src/lib/share/types.ts (the server cannot import from src); a unit test keeps
 * the two in step.
 */

export const HANDLE_RULE = /^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/

export const STAGES = ["egg", "caterpillar", "cocoon", "moth"] as const
export type Stage = (typeof STAGES)[number]

export const BADGE_IDS = [
  "first-entry",
  "streak-7",
  "streak-14",
  "streak-30",
  "entries-25",
  "entries-100",
  "weeks-4",
  "stage-deep",
  "stage-core",
  "stage-whole",
  "first-share",
  "first-invite",
] as const
export type BadgeId = (typeof BADGE_IDS)[number]

export const TONES = ["positive", "neutral", "negative"] as const
export type Tone = (typeof TONES)[number]

export const MAX_WEEKS = 12
/** The flower's cap (MAX_PETALS in src/components/soul/bloomModel.ts). */
export const MAX_PETALS = 34
export const MAX_STREAK = 5000
/** The largest honest snapshot (12 weeks of 34 coloured petals) is about 5 KB. */
export const MAX_SNAPSHOT_BYTES = 8 * 1024

export interface PublicWeek {
  start: string
  petals: number
  tones?: Tone[]
}

export interface PublicShow {
  garden: boolean
  colours: boolean
  stage: boolean
  badges: boolean
  streak: boolean
}

export interface PublicSnapshot {
  v: 1
  handle: string
  show: PublicShow
  onWall: boolean
  weeks?: PublicWeek[]
  stage?: Stage
  badges?: BadgeId[]
  streak?: number
  since?: string
  updatedAt: string
}

// ── Handles ─────────────────────────────────────────────────────────────────

/** Names that would read as the app itself, or collide with an address. Matched whole. */
const RESERVED = new Set([
  "admin", "administrator", "api", "app", "becoming", "pratyaksha", "official", "staff", "support", "help",
  "moderator", "mod", "root", "system", "security", "team", "about", "blog", "research", "brand", "login",
  "signup", "signin", "profile", "handle", "wall", "journeys", "public", "report", "null", "undefined",
  "anonymous", "everyone", "me", "you", "user", "users", "test", "demo",
])

/** Refused wherever they appear in a handle, after hyphens and look-alike digits are folded away. */
const BLOCKED_ANYWHERE = [
  "fuck", "shit", "cunt", "bitch", "nigger", "nigga", "faggot", "retard", "nazi", "hitler", "porn",
  "whore", "slut", "penis", "vagina", "pussy", "tranny", "molest", "suicide",
  "killyourself", "killurself", "jihad", "terrorist", "wetback", "asshole", "dickhead",
  "bastard", "wanker", "blowjob", "handjob", "cumshot", "rimjob", "bukkake", "incest", "selfharm",
]

/** Words that sit inside innocent ones ("peacock", "spice", "therapist", "saltwater"), so only refused as a whole part. */
const BLOCKED_PART = new Set([
  "cock", "dick", "spic", "fag", "rape", "rapist", "kys", "cum", "tit", "tits", "ass", "anal", "sex", "xxx", "hoe", "coon",
  "dyke", "gook", "paki", "isis", "pedo", "twat", "chink", "kike",
])

const fold = (s: string) => s.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t")

export type HandleProblem = "invalid" | "blocked"

/** Why a handle cannot be used, or null when it can. Whether it is taken is the store's question. */
export function handleProblem(handle: unknown): HandleProblem | null {
  if (typeof handle !== "string" || !HANDLE_RULE.test(handle) || handle.includes("--")) return "invalid"
  if (RESERVED.has(handle)) return "blocked"
  const parts = handle.split("-").map(fold)
  if (parts.some((p) => BLOCKED_PART.has(p))) return "blocked"
  const joined = fold(handle.replace(/-/g, ""))
  const plain = handle.replace(/[-0-9]/g, "")
  if (BLOCKED_ANYWHERE.some((w) => joined.includes(w) || plain.includes(w))) return "blocked"
  return null
}

// ── The snapshot ────────────────────────────────────────────────────────────

export type SnapshotCheck = { ok: true; snapshot: PublicSnapshot } | { ok: false; code: "invalid" | "handle-invalid" | "handle-blocked"; error: string }

const bad = (error: string): SnapshotCheck => ({ ok: false, code: "invalid", error })

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

/** The first key that is not allowed, or a required key that is missing. */
function keyProblem(obj: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): string | null {
  for (const key of Object.keys(obj)) if (!required.includes(key) && !optional.includes(key)) return `unknown field "${key.slice(0, 40)}"`
  for (const key of required) if (!(key in obj)) return `missing field "${key}"`
  return null
}

const isCount = (v: unknown, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max

/** A real calendar day written YYYY-MM-DD that falls on a Monday; returns its day number, else null. */
function mondayNumber(v: unknown): number | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const ms = Date.parse(`${v}T00:00:00Z`)
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== v) return null
  return new Date(ms).getUTCDay() === 1 ? ms / 86_400_000 : null
}

const SHOW_KEYS = ["garden", "colours", "stage", "badges", "streak"] as const
const SINCE_RULE = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/
const STAMP_RULE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

/**
 * Checks a request body against the allow-list and returns a clean copy built field by field, so
 * what is stored is never the object the client sent. A block must be present exactly when its
 * switch is on: a switched-off block cannot ride along unseen.
 */
export function checkSnapshot(body: unknown): SnapshotCheck {
  if (!isRecord(body)) return bad("The page must be an object.")
  const top = keyProblem(body, ["v", "handle", "show", "onWall", "updatedAt"], ["weeks", "stage", "badges", "streak", "since"])
  if (top) return bad(`Public page: ${top}.`)
  if (body.v !== 1) return bad("Public page: unknown version.")

  const problem = handleProblem(body.handle)
  if (problem === "invalid") {
    return { ok: false, code: "handle-invalid", error: "A handle is 3 to 24 lower-case letters, numbers or hyphens, and starts and ends with a letter or number." }
  }
  if (problem === "blocked") return { ok: false, code: "handle-blocked", error: "That handle is not available. Try another." }
  const handle = body.handle as string

  if (!isRecord(body.show)) return bad("Public page: show must be an object.")
  const showProblem = keyProblem(body.show, SHOW_KEYS)
  if (showProblem) return bad(`Public page: show has ${showProblem}.`)
  for (const key of SHOW_KEYS) if (typeof body.show[key] !== "boolean") return bad(`Public page: show.${key} must be true or false.`)
  const show: PublicShow = {
    garden: body.show.garden as boolean,
    colours: body.show.colours as boolean,
    stage: body.show.stage as boolean,
    badges: body.show.badges as boolean,
    streak: body.show.streak as boolean,
  }

  if (typeof body.onWall !== "boolean") return bad("Public page: onWall must be true or false.")
  if (typeof body.updatedAt !== "string" || !STAMP_RULE.test(body.updatedAt) || !Number.isFinite(Date.parse(body.updatedAt))) {
    return bad("Public page: updatedAt must be a time.")
  }

  const snapshot: PublicSnapshot = { v: 1, handle, show, onWall: body.onWall, updatedAt: body.updatedAt }

  if (("weeks" in body) !== show.garden) return bad("Public page: weeks must be sent exactly when the garden is shown.")
  if (show.garden) {
    if (!Array.isArray(body.weeks) || body.weeks.length > MAX_WEEKS) return bad(`Public page: at most ${MAX_WEEKS} weeks.`)
    const weeks: PublicWeek[] = []
    let previous = -Infinity
    for (const raw of body.weeks as unknown[]) {
      if (!isRecord(raw)) return bad("Public page: a week must be an object.")
      const weekProblem = keyProblem(raw, ["start", "petals"], ["tones"])
      if (weekProblem) return bad(`Public page: a week has ${weekProblem}.`)
      const day = mondayNumber(raw.start)
      if (day === null) return bad("Public page: a week starts on a Monday, written YYYY-MM-DD.")
      if (day <= previous) return bad("Public page: weeks must run oldest first, one each.")
      previous = day
      if (!isCount(raw.petals, MAX_PETALS)) return bad(`Public page: petals is a whole number up to ${MAX_PETALS}.`)
      const week: PublicWeek = { start: raw.start as string, petals: raw.petals }
      if (("tones" in raw) !== show.colours) return bad("Public page: tones must be sent exactly when colours are shown.")
      if (show.colours) {
        if (!Array.isArray(raw.tones) || raw.tones.length !== raw.petals) return bad("Public page: one tone for each petal.")
        if (!raw.tones.every((t) => typeof t === "string" && (TONES as readonly string[]).includes(t))) return bad("Public page: unknown tone.")
        week.tones = [...(raw.tones as Tone[])]
      }
      weeks.push(week)
    }
    snapshot.weeks = weeks
  }

  if (("stage" in body) !== show.stage) return bad("Public page: stage must be sent exactly when it is shown.")
  if (show.stage) {
    if (typeof body.stage !== "string" || !(STAGES as readonly string[]).includes(body.stage)) return bad("Public page: unknown stage.")
    snapshot.stage = body.stage as Stage
  }

  if (("badges" in body) !== show.badges) return bad("Public page: badges must be sent exactly when they are shown.")
  if (show.badges) {
    if (!Array.isArray(body.badges) || body.badges.length > BADGE_IDS.length) return bad("Public page: too many badges.")
    if (!body.badges.every((b) => typeof b === "string" && (BADGE_IDS as readonly string[]).includes(b))) return bad("Public page: unknown badge.")
    if (new Set(body.badges).size !== body.badges.length) return bad("Public page: a badge is listed twice.")
    snapshot.badges = [...(body.badges as BadgeId[])]
  }

  if (("streak" in body) !== show.streak) return bad("Public page: streak must be sent exactly when it is shown.")
  if (show.streak) {
    if (!isCount(body.streak, MAX_STREAK)) return bad("Public page: streak is a whole number of days.")
    snapshot.streak = body.streak
  }

  if ("since" in body) {
    if (typeof body.since !== "string" || !SINCE_RULE.test(body.since)) return bad("Public page: since is a month, written YYYY-MM.")
    snapshot.since = body.since
  }

  return { ok: true, snapshot }
}

// ── Words built only from a snapshot ────────────────────────────────────────

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const STAGE_NAME: Record<Stage, string> = { egg: "Surface", caterpillar: "Deep", cocoon: "Core", moth: "Whole" }

/** "2026-11" as "November 2026". */
export function sinceWords(since: string): string {
  const [year, month] = since.split("-").map(Number)
  return `${MONTHS[month - 1]} ${year}`
}

/** One line for link previews, made only of what the person switched on. */
export function describeSnapshot(s: PublicSnapshot): string {
  const parts: string[] = []
  if (s.since) parts.push(`Writing since ${sinceWords(s.since)}`)
  if (s.weeks && s.weeks.length > 0) parts.push(`${s.weeks.length}-week garden`)
  if (s.stage) parts.push(`${STAGE_NAME[s.stage]} stage`)
  if (s.badges && s.badges.length > 0) parts.push(`${s.badges.length} ${s.badges.length === 1 ? "badge" : "badges"}`)
  if (s.streak && s.streak > 1) parts.push(`${s.streak}-day streak`)
  return parts.length > 0 ? parts.join(" · ") : "A journey on Becoming"
}
