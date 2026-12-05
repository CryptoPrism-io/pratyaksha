import { test, expect, settle, expectLayout, record, daysAgo, UID } from "./helpers"

/*
 * Soul Mapping on the phone: Profile lists the topics as ruled rows by level, a topic opens Write
 * with its question, and a topic answered before shows that answer, dated. Ten entries on ten days
 * plus onboarding earn 250 karma, so Friendships is open and Love and romance is not.
 */

const TEN_DAYS = Array.from({ length: 10 }, (_, i) => record({ id: `s${i}`, date: daysAgo(i) }))
const FORTY_DAYS_AGO = daysAgo(40).toISOString()

test.describe("signed in, Friendships answered 40 days ago", () => {
  test.use({ signedIn: true })

  test.beforeEach(async ({ page, api }) => {
    api.entries = TEN_DAYS
    await page.addInitScript(
      ({ uid, at }) => {
        localStorage.setItem(`becoming.journey.v1:${uid}`, JSON.stringify({ soulAnswers: { friendships: [at] }, blueprintReviewed: {}, announced: [] }))
        localStorage.setItem(`becoming.journey.answers.v1:${uid}`, JSON.stringify({ friendships: { text: "Sam, from across the road.", at } }))
      },
      { uid: UID, at: FORTY_DAYS_AGO },
    )
  })

  test("Profile shows each level as a small label with its progress in words", async ({ page, open }) => {
    await open("/profile")
    await settle(page)
    const soul = page.locator("#soul-mapping")
    await expect(soul.getByRole("heading", { name: "Surface · easy starting points" })).toBeVisible()
    await expect(soul).toContainText("1 of 4 answered")
    await expect(soul).toContainText("0 of 6 answered")
    await expect(soul.getByRole("link", { name: /^Friendships/ })).toContainText("due again")
    await expect(soul.getByRole("link", { name: /^Love and romance/ })).toContainText("opens at 470 karma")
    await soul.scrollIntoViewIfNeeded()
    await expectLayout(page, "soul-profile")
  })

  test("a topic opens Write with its question in the serif and the last answer above it", async ({ page, open }) => {
    await open("/profile")
    await settle(page)
    await page.locator("#soul-mapping").getByRole("link", { name: /^Friendships/ }).click()
    const question = page.locator("#write-prompt")
    await expect(question).toHaveText("Who was your first best friend?")
    expect(await question.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Newsreader/)
    const last = page.getByRole("figure", { name: "Your last answer" })
    await expect(last).toContainText("Sam, from across the road.")
    await expect(last).toContainText(/Your answer on \d{1,2} \w{3}/)
    await expectLayout(page, "soul-write")
  })

  test("an everyday prompt stays a quiet sans line", async ({ page, open }) => {
    await open("/write?prompt=" + encodeURIComponent("What drained you today?"))
    const prompt = page.locator("#write-prompt")
    await expect(prompt).toHaveText("What drained you today?")
    expect(await prompt.evaluate((el) => getComputedStyle(el).fontFamily)).not.toMatch(/Newsreader/)
  })
})

test.describe("karma bonuses on the phone", () => {
  test("a fresh visit shows no Karma Gift toast; the header still counts karma", async ({ page, open }) => {
    await open("/today")
    await settle(page)
    // The gift lands a second after load.
    await page.waitForTimeout(1500)
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Karma Gift" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: /^Karma points: \d[\d,]*\./ })).toBeVisible()
  })
})
