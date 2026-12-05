import { test as base, expect } from "@playwright/test"

/*
 * Soul Mapping on the new desktop and the classic Logs page. Ten entries on ten days plus onboarding
 * earn 250 karma, so Friendships is open and Love and romance is not.
 */

const UID = "desktop-soul-user"

const day = (back: number) => {
  const d = new Date()
  d.setDate(d.getDate() - back)
  const pad = (n: number) => String(n).padStart(2, "0")
  return { iso: d.toISOString(), date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
}

const TEN_DAYS = Array.from({ length: 10 }, (_, i) => ({
  id: `s${i}`,
  createdTime: day(i).iso,
  fields: {
    Name: `Entry ${i}`,
    Type: "Reflection",
    Date: day(i).date,
    Text: `Words for entry ${i}`,
    User_ID: UID,
    "Inferred Mode": "Calm",
    "Entry Sentiment (AI)": "Positive",
    Snapshot: `Summary ${i}`,
    "Is Deleted?": false,
  },
}))

const test = base.extend<{ open: (url: string) => Promise<void> }>({
  open: async ({ page }, use) => {
    await page.route("**/api/**", (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries: TEN_DAYS } })
      return route.fulfill({ json: { success: true } })
    })
    await page.addInitScript(
      ({ uid, at }) => {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        localStorage.setItem("pratyaksha-onboarding-completed", "true")
        localStorage.setItem(
          "pratyaksha-test-user",
          JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
        )
        localStorage.setItem(`becoming.journey.v1:${uid}`, JSON.stringify({ soulAnswers: { friendships: [at] }, blueprintReviewed: {}, announced: [] }))
        localStorage.setItem(`becoming.journey.answers.v1:${uid}`, JSON.stringify({ friendships: { text: "Sam, from across the road.", at } }))
      },
      { uid: UID, at: day(40).iso },
    )
    await use(async (url) => {
      await page.goto(url)
    })
  },
})

test("Profile lists the topics as ruled rows with each level as a small label", async ({ page, open }) => {
  await open("/profile?desktop=new")
  const soul = page.locator("#soul-mapping")
  await expect(soul.getByRole("heading", { name: "Deep · needs some reflection" })).toBeVisible()
  await expect(soul).toContainText("1 of 4 answered")
  await expect(soul.getByRole("link", { name: /^Love and romance/ })).toContainText("opens at 470 karma")
  const heading = soul.getByRole("heading", { name: "Surface · easy starting points" })
  expect(await heading.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThanOrEqual(12)
})

test("a topic opens Write with a serif question and the last answer, dated", async ({ page, open }) => {
  await open("/profile?desktop=new")
  await page.locator("#soul-mapping").getByRole("link", { name: /^Friendships/ }).click()
  const question = page.locator("#write-prompt")
  await expect(question).toHaveText("Who was your first best friend?")
  expect(await question.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Newsreader/)
  await expect(page.getByRole("figure", { name: "Your last answer" })).toContainText(/Your answer on \d{1,2} \w{3}/)
})

test("with the journey off, Profile still lists topics as ruled rows with n of N done", async ({ page, open }) => {
  await open("/profile?desktop=new&gamify=off")
  const soul = page.locator("#soul-mapping")
  await expect(soul).toContainText("0 of 4 done")
  await expect(soul.getByRole("button", { name: /^Friendships/ })).toContainText("Write")
})

test("classic Logs: Soul Mapping opens as ruled rows and Today's Deep Dive is a plain section", async ({ page, open }) => {
  await open("/logs?desktop=classic")
  const deepDive = page.getByRole("region", { name: "Today's Deep Dive" })
  await expect(deepDive).toContainText("What's your earliest happy memory?")
  await expect(deepDive.getByRole("button", { name: "Write this" })).toBeVisible()

  const toggle = page.getByRole("button", { name: "Soul Mapping", exact: true })
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-expanded", "true")
  const section = page.getByRole("region", { name: "Soul Mapping" })
  await expect(section).toContainText("0 of 4 done")
  await expect(section.getByRole("button", { name: /^Love and romance/ })).toBeEnabled()
  await expect(section.getByRole("button", { name: /^Body and health/ })).toContainText("Write")
  await expect(section.getByRole("button", { name: /^Shadow self/ })).toBeDisabled()

  await section.getByRole("button", { name: /^Childhood memories/ }).click()
  await expect(page.getByText("Soul Mapping · Childhood memories")).toBeVisible()
})
