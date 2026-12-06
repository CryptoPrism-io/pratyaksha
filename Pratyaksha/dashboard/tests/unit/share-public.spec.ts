import { test, expect } from "@playwright/test"
import type { Entry } from "../../src/lib/airtable"
import { BADGES } from "../../src/lib/share/badges"
import { HANDLE_RULE, type PublicShow, type PublicSnapshot } from "../../src/lib/share/types"
import { DEFAULT_SHOW, PUBLIC_WEEKS, buildSnapshot, longestStreak, monthWords, readSnapshot, weekWords } from "../../src/lib/share/publicSnapshot"
import { MAX_PETALS as FLOWER_CAP } from "../../src/components/soul/bloomModel"
import * as server from "../../server/lib/publicSnapshot"
import { cardSvg, escapeHtml, previewHtml } from "../../server/lib/publicCard"

// Wednesday 2 December 2026; that week's Monday is 30 November.
const NOW = new Date(2026, 11, 2, 15, 30)
const ALL: PublicShow = { garden: true, colours: true, stage: true, badges: true, streak: true }

let n = 0
/** An entry whose every free-text field carries a marker that must never reach a snapshot. */
function entry(date: string, sentiment = "Positive", extra: Partial<Entry> = {}): Entry {
  n++
  return {
    id: `MARKER_ID_${n}`,
    name: `MARKER_TITLE_${n}`,
    type: "MARKER_TYPE",
    date,
    timestamp: `${date}T09:41:27.000Z`,
    text: `MARKER_TEXT my private words ${n}`,
    userId: "MARKER_USER",
    inferredMode: "MARKER_MOOD_Anxious",
    inferredEnergy: "MARKER_ENERGY",
    energyShape: "MARKER_SHAPE",
    contradiction: "MARKER_CONTRADICTION",
    snapshot: "MARKER_SNAPSHOT",
    loops: "MARKER_LOOPS",
    nextAction: "MARKER_NEXT",
    metaFlag: "MARKER_META",
    isSummary: false,
    summaryAI: "MARKER_SUMMARY",
    actionableInsightsAI: "MARKER_INSIGHT",
    entryLengthWords: 4242,
    daysSinceEntry: 0,
    isRecent: "MARKER_RECENT",
    sentimentAI: sentiment,
    themeTagsAI: ["MARKER_THEME_grief", "MARKER_THEME_work"],
    isBookmarked: false,
    isDeleted: false,
    ...extra,
  } as unknown as Entry
}

const journal = () => [
  entry("2026-08-17"), // older than the 12 weeks: only its month may show, as "since"
  entry("2026-11-03", "Negative"),
  entry("2026-11-04", "Positive"),
  entry("2026-11-05", "Neutral"),
  entry("2026-11-24", "Negative"),
  entry("2026-12-01", "Positive"),
  entry("2026-12-02", "Negative"),
]

const build = (show: PublicShow, entries = journal()) =>
  buildSnapshot({ entries, handle: "quiet-river", show, onWall: false, stage: "caterpillar", badges: ["streak-7", "first-entry"], streak: 9, now: NOW })

test.describe("buildSnapshot", () => {
  test("holds 12 weeks, oldest first, each a Monday with its entry count", () => {
    const s = build(DEFAULT_SHOW)
    expect(s.weeks).toHaveLength(PUBLIC_WEEKS)
    expect(s.weeks![0].start).toBe("2026-09-14")
    expect(s.weeks![11]).toEqual({ start: "2026-11-30", petals: 2 })
    expect(s.weeks!.find((w) => w.start === "2026-11-02")).toEqual({ start: "2026-11-02", petals: 3 })
    expect(s.weeks!.find((w) => w.start === "2026-11-23")).toEqual({ start: "2026-11-23", petals: 1 })
    for (const w of s.weeks!) expect(new Date(`${w.start}T12:00:00`).getDay()).toBe(1)
    expect(s.weeks!.reduce((sum, w) => sum + w.petals, 0)).toBe(6)
  })

  test("caps a week at the flower's cap", () => {
    const busy = Array.from({ length: FLOWER_CAP + 9 }, () => entry("2026-12-01"))
    const s = build(ALL, busy)
    expect(s.weeks![11].petals).toBe(FLOWER_CAP)
    expect(s.weeks![11].tones).toHaveLength(FLOWER_CAP)
  })

  test("tones are sent only when colours are on, and in a fixed order that hides the days", () => {
    expect(build(DEFAULT_SHOW).weeks!.every((w) => !("tones" in w))).toBe(true)
    const coloured = build(ALL)
    // Written negative, positive, neutral; published positive, neutral, negative.
    expect(coloured.weeks!.find((w) => w.start === "2026-11-02")!.tones).toEqual(["positive", "neutral", "negative"])
    for (const w of coloured.weeks!) expect(w.tones).toHaveLength(w.petals)
  })

  test("a block whose switch is off is left out entirely", () => {
    const none = build({ garden: false, colours: false, stage: false, badges: false, streak: false })
    expect(Object.keys(none).sort()).toEqual(["handle", "onWall", "show", "since", "updatedAt", "v"])
    const some = build({ garden: false, colours: true, stage: true, badges: false, streak: true })
    expect("weeks" in some).toBe(false)
    expect("badges" in some).toBe(false)
    expect(some.stage).toBe("caterpillar")
    expect(some.streak).toBe(9)
  })

  test("badges come out in the app's order, and only known ones", () => {
    const s = buildSnapshot({ entries: [], handle: "a-b", show: ALL, onWall: true, stage: "egg", badges: ["streak-7", "first-entry", "nope" as never], streak: 0, now: NOW })
    expect(s.badges).toEqual(["first-entry", "streak-7"])
    expect(s.onWall).toBe(true)
    expect("since" in s).toBe(false)
  })

  test("deleted entries count for nothing", () => {
    const s = build(ALL, [entry("2026-12-01"), entry("2026-12-01", "Negative", { isDeleted: true }), entry("2026-01-05", "Positive", { isDeleted: true })])
    expect(s.weeks![11].petals).toBe(1)
    expect(s.since).toBe("2026-12")
  })

  test("nothing private leaves: no text, title, mood word, theme, id or day", () => {
    const entries = journal()
    for (const show of [ALL, DEFAULT_SHOW]) {
      // updatedAt is when the page was published (the server replaces it with its own clock); it is not an entry's date.
      const { updatedAt, ...rest } = build(show, entries)
      expect(updatedAt).toBe(NOW.toISOString())
      const json = JSON.stringify(rest)
      expect(json).not.toContain("MARKER")
      expect(json).not.toContain("private words")
      expect(json).not.toContain("4242")
      expect(json).not.toMatch(/anxious|grief/i)
      // Entry days and times. The only day-level dates allowed are the weeks' Mondays.
      for (const e of entries) {
        const isMonday = new Date(`${e.date}T12:00:00`).getDay() === 1
        if (!isMonday) expect(json).not.toContain(e.date)
      }
      expect(json).not.toContain("09:41")
      const days = json.match(/\d{4}-\d{2}-\d{2}/g) ?? []
      expect(days).toHaveLength(show.garden ? 12 : 0)
      for (const d of days) expect(new Date(`${d}T12:00:00`).getDay()).toBe(1)
      expect(build(show, entries).since).toBe("2026-08")
    }
  })

  test("every string in a snapshot is a handle, a stage, a badge, a tone or a date", () => {
    const strings: string[] = []
    const walk = (v: unknown) => {
      if (typeof v === "string") strings.push(v)
      else if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === "object") Object.values(v).forEach(walk)
    }
    walk(build(ALL))
    const allowed = /^(quiet-river|egg|caterpillar|cocoon|moth|positive|neutral|negative|\d{4}-\d{2}(-\d{2})?|\d{4}-\d{2}-\d{2}T[\d:.]+Z)$/
    for (const s of strings) expect(s in BADGES || allowed.test(s), s).toBe(true)
  })

  test("what the builder makes, the server accepts", () => {
    for (const show of [ALL, DEFAULT_SHOW, { garden: false, colours: false, stage: false, badges: false, streak: false }]) {
      const built = build(show)
      const checked = server.checkSnapshot(JSON.parse(JSON.stringify(built)))
      expect(checked.ok, JSON.stringify(checked)).toBe(true)
      if (checked.ok) expect(checked.snapshot).toEqual(built)
    }
  })
})

test.describe("longestStreak", () => {
  test("is the longest run of days in a row, across months, ignoring repeats", () => {
    expect(longestStreak([])).toBe(0)
    expect(longestStreak([entry("2026-11-29"), entry("2026-11-30"), entry("2026-11-30"), entry("2026-12-01"), entry("2026-12-05")])).toBe(3)
    expect(longestStreak([entry("2026-12-05"), entry("2026-12-03")])).toBe(1)
  })
})

test.describe("words from a snapshot", () => {
  test("months and weeks read plainly", () => {
    expect(monthWords("2026-11")).toBe("November 2026")
    expect(weekWords("2026-11-02")).toBe("2 Nov")
    expect(weekWords("2026-11-02", true)).toBe("2 November")
  })
})

test.describe("readSnapshot (what the public page will draw)", () => {
  test("keeps a real snapshot as it is", () => {
    const built = build(ALL)
    expect(readSnapshot(JSON.parse(JSON.stringify(built)))).toEqual(built)
  })

  test("drops anything it does not know, so no free text can be drawn", () => {
    const read = readSnapshot({
      v: 1,
      handle: "quiet-river",
      show: { garden: true },
      onWall: "yes",
      updatedAt: "2026-12-02T10:00:00.000Z",
      bio: "MARKER free text",
      weeks: [{ start: "2026-11-30", petals: 2, tones: ["positive", "MARKER"], note: "MARKER" }, { start: "MARKER", petals: 1 }, "MARKER"],
      stage: "MARKER",
      badges: ["first-entry", "MARKER"],
      streak: "MARKER",
      since: "MARKER",
    })
    expect(JSON.stringify(read)).not.toContain("MARKER")
    expect(read!.weeks).toEqual([{ start: "2026-11-30", petals: 2, tones: ["positive"] }])
    expect(read!.badges).toEqual(["first-entry"])
    expect(read!.onWall).toBe(false)
  })

  test("is null for something that is not a snapshot or has a bad handle", () => {
    expect(readSnapshot(undefined)).toBeNull()
    expect(readSnapshot({ success: true })).toBeNull()
    expect(readSnapshot({ handle: "<script>alert(1)</script>" })).toBeNull()
    expect(readSnapshot({ handle: "Has Spaces" })).toBeNull()
  })
})

test.describe("the server's copy of the contract", () => {
  test("matches the app's handle rule, badges, stages and flower cap", () => {
    expect(server.HANDLE_RULE.source).toBe(HANDLE_RULE.source)
    expect([...server.BADGE_IDS]).toEqual(Object.keys(BADGES))
    expect([...server.STAGES]).toEqual(["egg", "caterpillar", "cocoon", "moth"])
    expect(server.MAX_PETALS).toBe(FLOWER_CAP)
    expect(server.MAX_WEEKS).toBe(PUBLIC_WEEKS)
  })
})

const good = (): Record<string, unknown> => JSON.parse(JSON.stringify(build(ALL)))
const refused = (body: unknown) => {
  const checked = server.checkSnapshot(body)
  expect(checked.ok, String(JSON.stringify(body)).slice(0, 200)).toBe(false)
  return checked as Extract<server.SnapshotCheck, { ok: false }>
}

test.describe("checkSnapshot (the server's allow-list)", () => {
  test("accepts a full snapshot and returns a clean copy", () => {
    const body = good()
    const checked = server.checkSnapshot(body)
    expect(checked.ok).toBe(true)
    if (checked.ok) {
      expect(checked.snapshot).toEqual(body)
      expect(checked.snapshot).not.toBe(body)
    }
  })

  test("refuses things that are not objects", () => {
    for (const body of [null, undefined, "text", 7, [], [good()]]) refused(body)
  })

  test("refuses unknown keys at every level", () => {
    refused({ ...good(), bio: "hello" })
    refused({ ...good(), text: "MARKER entry text" })
    refused({ ...good(), show: { ...ALL, moods: true } })
    const withNote = good()
    ;(withNote.weeks as Record<string, unknown>[])[0].note = "a hard week"
    refused(withNote)
    refused({ ...good(), __proto__: { x: 1 }, entries: [] })
  })

  test("refuses missing keys and the wrong version", () => {
    for (const key of ["v", "handle", "show", "onWall", "updatedAt"]) {
      const body = good()
      delete body[key]
      refused(body)
    }
    refused({ ...good(), v: 2 })
    refused({ ...good(), show: { garden: true } })
    refused({ ...good(), show: { ...ALL, garden: "true" } })
    refused({ ...good(), onWall: "yes" })
  })

  test("refuses any string that is not a handle, stage, badge, tone or date", () => {
    refused({ ...good(), stage: "sad" })
    refused({ ...good(), stage: "I felt awful on Tuesday" })
    refused({ ...good(), badges: ["first-entry", "my secret"] })
    refused({ ...good(), badges: ["first-entry", "first-entry"] })
    refused({ ...good(), since: "November" })
    refused({ ...good(), since: "2026-13" })
    refused({ ...good(), since: "2026-11-03" })
    refused({ ...good(), updatedAt: "yesterday" })
    refused({ ...good(), updatedAt: "2026-12-02T10:00:00.000Z and some words" })
    refused({ ...good(), streak: "9" })
    const tone = good()
    ;(tone.weeks as { tones: string[] }[])[11].tones[0] = "despair"
    refused(tone)
  })

  test("refuses a day that is not a Monday, weeks out of order and impossible dates", () => {
    const tuesday = good()
    ;(tuesday.weeks as { start: string }[])[11].start = "2026-12-01"
    refused(tuesday)
    const twice = good()
    ;(twice.weeks as { start: string }[])[11].start = (twice.weeks as { start: string }[])[10].start
    refused(twice)
    const unreal = good()
    ;(unreal.weeks as { start: string }[])[11].start = "2026-02-30"
    refused(unreal)
    const stamped = good()
    ;(stamped.weeks as { start: string }[])[11].start = "2026-11-30T09:41:00Z"
    refused(stamped)
  })

  test("refuses oversize arrays and numbers", () => {
    const week = { start: "2026-11-30", petals: 0, tones: [] }
    refused({ ...good(), weeks: Array.from({ length: 13 }, () => week) })
    const fat = good()
    ;(fat.weeks as { petals: number; tones: string[] }[])[11] = { ...week, petals: 35, tones: Array(35).fill("positive") } as never
    refused(fat)
    const uneven = good()
    ;(uneven.weeks as { tones: string[] }[])[11].tones.push("positive")
    refused(uneven)
    refused({ ...good(), badges: Array(13).fill("first-entry") })
    refused({ ...good(), streak: 5001 })
    refused({ ...good(), streak: -1 })
    refused({ ...good(), streak: 1.5 })
  })

  test("refuses a block that rides along with its switch off, or is missing with it on", () => {
    refused({ ...good(), show: { ...ALL, stage: false } })
    refused({ ...good(), show: { ...ALL, badges: false } })
    refused({ ...good(), show: { ...ALL, streak: false } })
    refused({ ...good(), show: { ...ALL, garden: false } })
    refused({ ...good(), show: { ...ALL, colours: false } }) // tones present, colours off
    const noStage = good()
    delete noStage.stage
    refused(noStage)
  })

  test("says why a handle was refused", () => {
    expect(refused({ ...good(), handle: "Quiet River" }).code).toBe("handle-invalid")
    expect(refused({ ...good(), handle: "ab" }).code).toBe("handle-invalid")
    expect(refused({ ...good(), handle: "-abc" }).code).toBe("handle-invalid")
    expect(refused({ ...good(), handle: "a".repeat(25) }).code).toBe("handle-invalid")
    expect(refused({ ...good(), handle: 12345 }).code).toBe("handle-invalid")
    expect(refused({ ...good(), handle: "admin" }).code).toBe("handle-blocked")
    expect(refused({ ...good(), handle: "sh1t-happens" }).code).toBe("handle-blocked")
  })
})

test.describe("handleProblem", () => {
  test("allows ordinary handles, including ones that merely contain a short word", () => {
    for (const h of ["quiet-river", "yogesh", "abc", "peacock-blue", "spice-route", "class-of-99", "a1b2c3", "x".repeat(24)]) {
      expect(server.handleProblem(h), h).toBeNull()
    }
  })

  test("refuses reserved names and blocked words, however they are dressed", () => {
    for (const h of ["admin", "becoming", "support", "api", "f-u-c-k", "fuck99", "xfuckx", "n1gger", "big-dick", "nazi-fan", "kys"]) {
      expect(server.handleProblem(h), h).toBe("blocked")
    }
  })

  test("refuses anything outside the rule", () => {
    for (const h of ["", "ab", "UPPER", "has space", "under_score", "trailing-", "double--hyphen", "émile", "a/b", "../etc", "<b>x</b>", null, 7, {}]) {
      expect(server.handleProblem(h), String(h)).toBe("invalid")
    }
  })
})

test.describe("link preview", () => {
  const snapshot = build(ALL) as PublicSnapshot
  const INDEX = `<!doctype html><html><head>\n<title>Becoming - Cognitive Journal</title>\n<meta name="description" content="old" />\n<meta property="og:title" content="old" />\n<meta property="twitter:card" content="summary_large_image" />\n<link rel="icon" href="/icons/icon.svg" />\n</head><body><div id="root"></div></body></html>`

  test("describes the page from the snapshot only", () => {
    expect(server.describeSnapshot(snapshot)).toBe("Writing since August 2026 · 12-week garden · Deep stage · 2 badges · 9-day streak")
    expect(server.describeSnapshot({ v: 1, handle: "abc", show: { garden: false, colours: false, stage: false, badges: false, streak: false }, onWall: false, updatedAt: "" })).toBe(
      "A journey on Becoming",
    )
  })

  test("replaces the app's own tags with this page's", () => {
    const html = previewHtml(INDEX, snapshot, "https://example.test")
    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html).toContain("<title>quiet-river on Becoming</title>")
    expect(html).toContain('<meta property="og:title" content="quiet-river on Becoming" />')
    expect(html).toContain('<meta property="og:description" content="Writing since August 2026 · 12-week garden · Deep stage · 2 badges · 9-day streak" />')
    expect(html).toContain('<meta property="og:image" content="https://example.test/api/public/quiet-river/card.svg" />')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(html).toContain('<meta name="robots" content="noindex" />')
    expect(html).not.toContain('content="old"')
    expect(html).toContain('<link rel="icon" href="/icons/icon.svg" />')
    expect(html).toContain('<div id="root"></div>')
  })

  test("escapes everything, even a handle that could never pass the rule", () => {
    const nasty = { ...snapshot, handle: `"><script>alert(1)</script>&$&` } as PublicSnapshot
    const html = previewHtml(INDEX, nasty, `https://example.test"><img src=x>`)
    expect(html).not.toContain("<script>alert(1)")
    expect(html).not.toContain("<img src=x>")
    expect(html).toContain("&lt;script&gt;")
    const svg = cardSvg(nasty)
    expect(svg).not.toContain("<script>")
    expect(svg).toContain("&lt;script&gt;alert(1)&lt;/script&gt;&amp;$&amp;")
    expect(escapeHtml(`<a href='x' title="y">&</a>`)).toBe("&lt;a href=&#39;x&#39; title=&quot;y&quot;&gt;&amp;&lt;/a&gt;")
  })

  test("draws one flower per week and nothing but allow-listed text", () => {
    const svg = cardSvg(snapshot)
    expect(svg.startsWith("<svg")).toBe(true)
    expect(svg.match(/<g transform="translate/g)).toHaveLength(12)
    const text = [...svg.matchAll(/<(?:text|title)[^>]*>([^<]*)</g)].map((m) => m[1])
    expect(text).toEqual(["quiet-river on Becoming", "quiet-river", "on Becoming", "Writing since August 2026", "One flower for each week"])
    expect(svg).not.toMatch(/<script|<foreignObject|href=/i)
    expect(cardSvg({ ...snapshot, weeks: undefined, show: { ...ALL, garden: false } }).match(/<g transform="translate/g)).toHaveLength(1)
  })
})
