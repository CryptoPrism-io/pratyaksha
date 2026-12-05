import { test, expect } from "@playwright/test"
import { EMPTY_JOURNEY, earnedKarma, inviteAfterSave, unlockState, untilNext, type JourneyRecord } from "../../src/lib/unlocks/engine"

const now = new Date("2026-12-04T12:00:00Z")
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString()
const journey = (over: Partial<JourneyRecord> = {}): JourneyRecord => ({ ...EMPTY_JOURNEY, ...over })

test.describe("earned karma", () => {
  test("counts writing and answers, not gifts or spending", () => {
    const j = journey({ soulAnswers: { joys: [daysAgo(3)] }, blueprintReviewed: { "bp:career:vision": daysAgo(2) } })
    expect(earnedKarma({ entries: 12, writingDays: 10, onboarded: true }, j)).toBe(12 * 10 + 10 * 10 + 25 + 25 + 50)
  })
})

test.describe("unlock state", () => {
  test("a new person has the first topic and Blueprint vision open, and Rama only", () => {
    const s = unlockState(0, journey(), now)
    expect(s.steps.filter((x) => x.open).map((x) => x.id)).toEqual(["soul:interests", "bp:career:vision"])
    expect(s.next?.id).toBe("soul:joys")
    expect(s.modes.map((m) => [m.id, m.open])).toEqual([["rama", true], ["krishna", false], ["shiva", false]])
  })

  test("Krishna needs both the karma and all four Surface topics", () => {
    const enoughKarmaOnly = unlockState(600, journey(), now)
    expect(enoughKarmaOnly.modes.find((m) => m.id === "krishna")?.open).toBe(false)
    expect(enoughKarmaOnly.modes.find((m) => m.id === "krishna")?.needs).toContain("4 Surface topics answered (0 so far)")
    const surface = { interests: [daysAgo(9)], joys: [daysAgo(8)], friendships: [daysAgo(7)], childhood: [daysAgo(6)] }
    expect(unlockState(600, journey({ soulAnswers: surface }), now).modes.find((m) => m.id === "krishna")?.open).toBe(true)
  })

  test("fresh lists open steps not yet announced", () => {
    const s = unlockState(180, journey({ announced: ["soul:interests", "bp:career:vision"] }), now)
    expect(s.fresh.map((x) => x.id)).toEqual(["soul:joys", "soul:friendships", "soul:childhood", "bp:career:full"])
  })

  test("a topic answered 30 days ago is due again, not sooner", () => {
    expect(unlockState(200, journey({ soulAnswers: { joys: [daysAgo(29)] } }), now).steps.find((x) => x.id === "soul:joys")?.dueAgain).toBe(false)
    const s = unlockState(200, journey({ soulAnswers: { joys: [daysAgo(31)] } }), now)
    expect(s.steps.find((x) => x.id === "soul:joys")?.dueAgain).toBe(true)
  })

  test("time to the next step reads in plain words", () => {
    expect(untilNext(unlockState(900, journey(), now), 20)).toBe("about 2 days of writing")
    expect(untilNext(unlockState(0, journey(), now), 20)).toBe("about 3 days of writing")
  })
})

test.describe("invitation after a save", () => {
  const open = unlockState(500, journey(), now)

  test("an entry about friends invites Friendships", () => {
    const invite = inviteAfterSave(open, journey(), { text: "Dinner with old friends tonight." }, now)
    expect(invite).toMatchObject({ kind: "soul", reason: "touches", step: { id: "soul:friendships" } })
  })

  test("at most one Soul Mapping invitation a day", () => {
    const j = journey({ lastSoulInvite: now.toISOString().slice(0, 10), blueprintReviewed: { "bp:career:vision": daysAgo(1), "bp:career:full": daysAgo(1), "bp:health": daysAgo(1), "bp:relationships": daysAgo(1) } })
    expect(inviteAfterSave(open, j, { text: "Dinner with old friends." }, now)).toBeNull()
  })

  test("not within 14 days of the last answer, even if the entry touches it", () => {
    const j = journey({ soulAnswers: { friendships: [daysAgo(10)] }, blueprintReviewed: { "bp:career:vision": daysAgo(1), "bp:career:full": daysAgo(1), "bp:health": daysAgo(1), "bp:relationships": daysAgo(1) } })
    expect(inviteAfterSave(unlockState(500, j, now), j, { text: "Dinner with old friends." }, now)).toBeNull()
  })

  test("nothing right after a hard entry", () => {
    expect(inviteAfterSave(open, journey(), { text: "Fight with a friend.", tone: "negative" }, now)).toBeNull()
  })

  test("with no topic touched, a new Blueprint area is offered, at most once a week", () => {
    const first = inviteAfterSave(open, journey(), { text: "Quiet day." }, now)
    expect(first).toMatchObject({ kind: "blueprint", reason: "new", step: { id: "bp:career:vision" } })
    expect(inviteAfterSave(open, journey({ lastBlueprintInvite: daysAgo(3) }), { text: "Quiet day." }, now)).toBeNull()
  })
})

test("one invitation a day of any kind", () => {
  const s = unlockState(500, journey(), now)
  const j = journey({ lastBlueprintInvite: now.toISOString().slice(0, 10) })
  expect(inviteAfterSave(s, j, { text: "Dinner with old friends." }, now)).toBeNull()
})
