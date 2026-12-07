import { type Page } from "@playwright/test"
import { test as base, expect } from "../support/quiet"

/*
 * The unlock journey's quiet lines on the new desktop, shown only with ?gamify=preview.
 * Ten entries on ten days plus onboarding earn 250 karma: Friendships (100) and Work and purpose
 * (250) are open; Love and romance (470) and Krishna (280) are not.
 */

const UID = "desktop-unlocks-user"

const day = (back: number) => {
  const d = new Date()
  d.setDate(d.getDate() - back)
  const pad = (n: number) => String(n).padStart(2, "0")
  return { iso: d.toISOString(), date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
}

const TEN_DAYS = Array.from({ length: 10 }, (_, i) => ({
  id: `u${i}`,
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

const processed = {
  success: true,
  entry: { id: "new1", fields: { Type: "Reflection" } },
  processing: {
    intent: { type: "Reflection", name: "Friends", snapshot: "Friends", format: "Quick Log", isConsolidated: false },
    emotion: { inferredMode: "Hopeful", inferredEnergy: "Medium", energyShape: "Rising", sentimentAI: "Positive" },
    themes: { themeTagsAI: ["friends"], contradiction: null, loops: null },
    insights: { summaryAI: "You enjoyed time with people you love.", actionableInsightsAI: "", nextAction: "" },
  },
}

const test = base.extend<{ open: (url: string) => Promise<void> }>({
  open: async ({ page }, use) => {
    await page.route("**/api/**", (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === "/api/process-entry") return route.fulfill({ json: processed })
      if (url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries: TEN_DAYS } })
      return route.fulfill({ json: { success: true } })
    })
    await page.addInitScript(
      ({ uid, key, today }) => {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        localStorage.setItem(
          "pratyaksha-test-user",
          JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
        )
        // This week's Blueprint invitation is already used, so only Soul Mapping can invite here.
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, JSON.stringify({ soulAnswers: {}, blueprintReviewed: {}, announced: [] }))
        }
      },
      { uid: UID, key: `becoming.journey.v1:${UID}`, today: new Date().toISOString().slice(0, 10) },
    )
    await use(async (url) => {
      await page.goto(url + (url.includes("?") ? "&" : "?") + "desktop=new")
    })
  },
})

async function save(page: Page, text: string) {
  await page.getByLabel("Your entry").fill(text)
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByRole("region", { name: "What I heard" })).toBeVisible()
}

test.describe("preview on", () => {
  test("Today announces what opened once, and says what is next", async ({ page, open }) => {
    await open("/today?gamify=preview")
    const news = page.getByRole("link", { name: /^New: .*Write about it when it fits\.$/ })
    await expect(news).toBeVisible()
    await expect(page.getByText(/^Next: Body and health opens at 300 karma/)).toBeVisible()
    await page.reload()
    await expect(page.getByText(/^Next: Body and health/)).toBeVisible()
    await expect(news).toHaveCount(0)
  })

  test("answering Friendships from its link counts, and Profile shows it answered", async ({ page, open }) => {
    await open("/write?gamify=preview&topic=friendships&prompt=" + encodeURIComponent("Who was your first best friend?"))
    await expect(page.locator("#write-prompt")).toContainText("Who was your first best friend?")
    await save(page, "My first best friend was Sam, from the house across the road.")
    await expect(page.getByTestId("unlock-invite")).toHaveCount(0)
    await open("/profile")
    const row = page.locator("#soul-mapping").getByRole("link", { name: /^Friendships/ })
    await expect(row).toContainText("answered")
    await expect(page.getByTestId("soul-summary")).toHaveText("275 karma earned · 5 of 17 topics open")
    // Coming back to the topic shows what was written last time.
    await row.click()
    await expect(page.getByRole("figure", { name: "Your last answer" })).toContainText("My first best friend was Sam")
  })

  test("an entry about friends invites to Friendships once a day", async ({ page, open }) => {
    await open("/write?gamify=preview")
    await expect(page.getByText(/^Next: /)).toHaveCount(0)
    await save(page, "Spent the whole weekend with old friends by the lake.")
    const invite = page.getByTestId("unlock-invite")
    await expect(invite).toHaveText("This touches Friendships. Go deeper on it? +25 karma")
    await page.getByRole("button", { name: "Write another" }).click()
    await save(page, "Called two friends tonight.")
    await expect(page.getByTestId("unlock-invite")).toHaveCount(0)
  })

  test("Profile shows when a closed topic opens, and keeps it usable", async ({ page, open }) => {
    await open("/profile?gamify=preview")
    const row = page.locator("#soul-mapping").getByRole("link", { name: /^Love and romance/ })
    await expect(row).toContainText("opens at 470 karma")
    await row.click()
    await expect(page.locator("#write-prompt")).toContainText("Your first love — what was it like?")
  })

  test("the Chat mode choice says what opens Krishna, and Krishna stays selectable", async ({ page, open }) => {
    await open("/chat?gamify=preview")
    await expect(page.getByText("Krishna: Opens with 280 karma earned (you have 250) and 4 Surface topics answered (0 so far).")).toBeVisible()
    await expect(page.getByText(/^Rama: Opens with/)).toHaveCount(0)
    const krishna = page.getByRole("radio", { name: /Krishna/ })
    await krishna.click()
    await expect(krishna).toHaveAttribute("aria-checked", "true")
  })
})

test("on by default: a device with no switch sees the journey lines", async ({ page, open }) => {
  await open("/today")
  await expect(page.getByText(/^Next: /)).toBeVisible()
  await expect(page.getByRole("button", { name: /Journey preview/ })).toHaveCount(0)
})

test("?gamify=off: none of the journey lines appear, and the choice is remembered", async ({ page, open }) => {
  await open("/today?gamify=off")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  await expect(page.getByText(/^New: |^Next: /)).toHaveCount(0)
  await open("/profile")
  await expect(page.locator("#soul-mapping")).not.toContainText("opens at")
  await expect(page.getByTestId("soul-summary")).toHaveCount(0)
  await open("/write")
  await save(page, "Spent the whole weekend with old friends by the lake.")
  await expect(page.getByTestId("unlock-invite")).toHaveCount(0)
  await open("/chat")
  await expect(page.getByRole("radio", { name: /Krishna/ })).toBeVisible()
  await expect(page.getByText(/Opens with/)).toHaveCount(0)
})
