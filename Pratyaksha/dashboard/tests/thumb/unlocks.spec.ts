import type { Page } from "@playwright/test"
import { test, expect, settle, expectLayout, record, daysAgo, UID } from "./helpers"

/*
 * The unlock journey's quiet lines, shown only on a device that opted in with ?gamify=preview.
 * Ten entries on ten days plus onboarding earn 250 karma: Friendships (100) and Work and purpose
 * (250) are open; Love and romance (470) and Krishna (280) are not.
 */

test.use({ signedIn: true })

const TEN_DAYS = Array.from({ length: 10 }, (_, i) => record({ id: `u${i}`, date: daysAgo(i) }))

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

test.beforeEach(async ({ page, api }) => {
  api.entries = TEN_DAYS
  api.handler = async (c, route) => {
    if (c.path === "/api/process-entry") {
      await route.fulfill({ json: processed })
      return true
    }
  }
  // This week's Blueprint invitation is already used, so only Soul Mapping can invite here.
  await page.addInitScript(
    ({ key, today }) => {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify({ soulAnswers: {}, blueprintReviewed: {}, announced: [] }))
      }
    },
    { key: `becoming.journey.v1:${UID}`, today: new Date().toISOString().slice(0, 10) },
  )
})

async function save(page: Page, text: string) {
  await page.getByLabel("Your entry").fill(text)
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByRole("dialog")).toContainText("What I heard")
}

test.describe("preview on", () => {
  test("Today announces what opened once, and says what is next", async ({ page, open }) => {
    await open("/today?gamify=preview")
    const news = page.getByRole("link", { name: /^New: .*Write about it when it fits\.$/ })
    await expect(news).toBeVisible()
    await expect(page.getByText(/^Next: Body and health opens at 300 karma/)).toBeVisible()
    await expectLayout(page, "unlocks-today")
    await page.reload()
    await settle(page)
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
  })

  test("an entry about friends invites to Friendships once a day", async ({ page, open }) => {
    await open("/write?gamify=preview")
    await settle(page)
    await save(page, "Spent the whole weekend with old friends by the lake.")
    const invite = page.getByTestId("unlock-invite")
    await expect(invite).toHaveText("This touches Friendships. Go deeper on it? +25 karma")
    await expect(invite).toHaveAttribute("href", /\/write\?topic=friendships&prompt=/)
    await expectLayout(page, "unlocks-invite")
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

  test("the Chat mode picker says what opens Krishna, and Krishna stays selectable", async ({ page, open }) => {
    await open("/chat?gamify=preview")
    await page.getByRole("button", { name: "Choose chat mode" }).click()
    const krishna = page.getByRole("radio", { name: /Krishna/ })
    await expect(krishna).toContainText("Opens with 280 karma earned (you have 250) and 4 Surface topics answered (0 so far).")
    await expect(page.getByRole("radio", { name: /Rama/ })).not.toContainText("Opens with")
    await krishna.click()
    await expect(page.getByRole("button", { name: "Choose chat mode" })).toContainText("Krishna")
  })
})

test("on by default: a device with no switch sees the journey lines", async ({ page, open }) => {
  await open("/today")
  await expect(page.getByText(/^Next: /)).toBeVisible()
  await expect(page.getByRole("button", { name: /Journey preview/ })).toHaveCount(0)
})

test.describe("?gamify=off", () => {
  test("none of the journey lines appear", async ({ page, open }) => {
    await open("/today?gamify=off")
    await settle(page)
    await expect(page.getByText(/^New: |^Next: /)).toHaveCount(0)
    await open("/profile")
    await expect(page.locator("#soul-mapping")).not.toContainText("opens at")
    await expect(page.getByTestId("soul-summary")).toHaveCount(0)
    await open("/write")
    await settle(page)
    await save(page, "Spent the whole weekend with old friends by the lake.")
    await expect(page.getByTestId("unlock-invite")).toHaveCount(0)
    await open("/chat")
    await page.getByRole("button", { name: "Choose chat mode" }).click()
    await expect(page.getByRole("radio", { name: /Krishna/ })).toBeVisible()
    await expect(page.getByText(/Opens with/)).toHaveCount(0)
  })
})
