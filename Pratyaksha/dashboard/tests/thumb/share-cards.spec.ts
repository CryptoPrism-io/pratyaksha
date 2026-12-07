import type { Page } from "@playwright/test"
import { test, expect, expectLayout, still, record, weekEntries, UID } from "./helpers"

/** Share cards on a phone: a win becomes a picture and goes to the system share sheet. */

const STORE_KEY = `becoming.share.v1:${UID}`

interface Shared {
  name: string
  type: string
  size: number
  keys: string[]
}

/** Replaces the system share sheet: records the file it was handed, or closes without choosing. */
async function stubShare(page: Page, behaviour: "send" | "cancel") {
  await page.addInitScript((behaviour) => {
    const w = window as unknown as { __shared: Shared[] }
    w.__shared = []
    navigator.canShare = (data?: ShareData) => Boolean(data?.files?.length)
    navigator.share = async (data?: ShareData) => {
      if (behaviour === "cancel") throw new DOMException("Share canceled", "AbortError")
      const file = data!.files![0]
      w.__shared.push({ name: file.name, type: file.type, size: file.size, keys: Object.keys(data!) })
    }
  }, behaviour)
}

const shared = (page: Page) => page.evaluate(() => (window as unknown as { __shared: Shared[] }).__shared)
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORE_KEY)

async function openWeekCard(page: Page, open: (url: string) => Promise<void>) {
  await open("/patterns")
  // The garden is drawn only once the journal has loaded.
  await expect(page.locator("[data-soul=garden]")).toBeVisible()
  await page.getByRole("button", { name: "Share this week" }).click()
  const sheet = page.getByRole("dialog", { name: "Share this win" })
  await expect(sheet).toBeVisible()
  return sheet
}

/** Opens Write and waits for the journal: the win is only worked out from a loaded journal. */
async function openWriteWithJournal(page: Page, open: (url: string) => Promise<void>) {
  const journal = page.waitForResponse((r) => r.url().includes("/api/entries"))
  await open("/write")
  await journal
  await still(page)
}

test.describe("signed in", () => {
  test.use({ signedIn: true })

  test("this week's flower goes to the share sheet as a picture, and the first share earns the badge once", { tag: "@quick" }, async ({ page, open, api }) => {
    api.entries = weekEntries()
    await stubShare(page, "send")
    const sheet = await openWeekCard(page, open)
    const preview = sheet.getByTestId("share-card-preview")
    await expect(preview.getByRole("img")).toHaveAccessibleName(/Three entries so far this week/)
    await expect(preview).toContainText("Becoming")
    await expect(preview).toContainText("ai-becoming.web.app")
    await expectLayout(page, "share-sheet")

    await sheet.getByRole("button", { name: "Share", exact: true }).click()
    await expect(sheet.getByText('The "Shared a win" badge is yours.')).toBeVisible()
    const sent = await shared(page)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ name: "becoming-win.png", type: "image/png" })
    expect(sent[0].size).toBeGreaterThan(10_000)
    expect(await stored(page)).toContain("sharedOn")

    // A second share is not a second badge.
    await sheet.getByRole("button", { name: "Close" }).click()
    await page.getByRole("button", { name: "Share this week" }).click()
    await sheet.getByRole("button", { name: "Share", exact: true }).click()
    await expect(sheet.getByText("Your card is on its way.")).toBeVisible()
    await expect(sheet.getByTestId("share-badge-earned")).toHaveCount(0)
    expect(await shared(page)).toHaveLength(2)
  })

  test("the card shows nothing from the entries: no words, no mood", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await stubShare(page, "send")
    const sheet = await openWeekCard(page, open)
    const svg = await sheet.getByTestId("share-card-preview").innerHTML()
    for (const word of ["Words for", "Summary", "Entry w", "Calm", "Anxious", "Walk after lunch", "Negative"]) expect(svg).not.toContain(word)
    expect(svg.match(/data-petal="positive"/g)).toHaveLength(3)
    expect(svg).not.toContain('data-petal="negative"')
  })

  test("the line is the person's own: empty at first, counted, and kept to 80 characters", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await stubShare(page, "send")
    const sheet = await openWeekCard(page, open)
    const line = sheet.getByLabel(/Add a line of your own/)
    await expect(line).toHaveValue("")
    await expect(sheet.getByTestId("share-line-count")).toHaveText("0/80")
    await line.fill("x".repeat(120))
    await expect(line).toHaveValue("x".repeat(80))
    await expect(sheet.getByTestId("share-line-count")).toHaveText("80/80")
    await line.fill("One page at a time.")
    await expect(sheet.getByTestId("share-card-preview")).toContainText("One page at a time.")
  })

  test("closing the share sheet without choosing is not an error and earns nothing", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await stubShare(page, "cancel")
    const sheet = await openWeekCard(page, open)
    await sheet.getByRole("button", { name: "Share", exact: true }).click()
    await expect(sheet.getByRole("button", { name: "Share", exact: true })).toBeEnabled()
    await expect(sheet.getByTestId("share-notice")).toHaveText("")
    await expect(sheet.getByTestId("share-badge-earned")).toHaveCount(0)
    expect(await stored(page)).toBeNull()
  })

  test("a week with nothing written offers no share", async ({ page, open, api }) => {
    const monthAgo = new Date()
    monthAgo.setDate(monthAgo.getDate() - 21)
    api.entries = [record({ id: "old", date: monthAgo })]
    await open("/patterns")
    await expect(page.locator("[data-soul=garden]")).toBeVisible()
    await expect(page.getByTestId("share-win")).toHaveCount(0)
  })

  test("the save that brings the week's flower to seven petals offers the card; Escape closes only the card", async ({ page, open, api }) => {
    api.entries = Array.from({ length: 6 }, (_, i) => record({ id: `s${i}`, date: new Date() }))
    api.handler = async (c, route) => {
      if (c.path !== "/api/process-entry") return
      await route.fulfill({
        json: {
          success: true,
          entry: { id: "new1", fields: { Type: "Reflection" } },
          processing: {
            intent: { type: "Reflection", name: "A quiet morning", snapshot: "Quiet start", format: "Quick Log", isConsolidated: false },
            emotion: { inferredMode: "Hopeful", inferredEnergy: "High", energyShape: "Rising", sentimentAI: "Positive" },
            themes: { themeTagsAI: ["rest"], contradiction: null, loops: null },
            insights: { summaryAI: "You felt rested.", actionableInsightsAI: "", nextAction: "" },
          },
        },
      })
      return true
    }
    await stubShare(page, "send")
    await openWriteWithJournal(page, open)
    await page.getByLabel("Your entry").fill("I slept well and feel ready.")
    await page.getByRole("button", { name: "Save", exact: true }).click()
    const heard = page.getByRole("dialog", { name: "What I heard" })
    await expect(heard).toBeVisible()
    await heard.getByRole("button", { name: "Share this win" }).click()
    const card = page.getByRole("dialog", { name: "Share this win" })
    await expect(card.getByRole("img")).toHaveAccessibleName(/Seven entries so far this week/)
    await expect(card.getByTestId("share-card-preview")).not.toContainText("slept")
    // The key goes to the field once it holds the focus; pressed earlier, it can land nowhere.
    const line = card.getByLabel(/Add a line of your own/)
    await line.focus()
    await expect(line).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(card).toHaveCount(0)
    await expect(page.getByText("What I heard")).toBeVisible()
  })

  test("an ordinary save offers no card", async ({ page, open, api }) => {
    api.entries = weekEntries()
    api.handler = async (c, route) => {
      if (c.path !== "/api/process-entry") return
      await route.fulfill({ json: { success: true, entry: { id: "new1", fields: { Type: "Reflection" } } } })
      return true
    }
    await openWriteWithJournal(page, open)
    await page.getByLabel("Your entry").fill("I slept well and feel ready.")
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByTestId("share-win")).toHaveCount(0)
  })
})

test("signed out, the demo journal's week is not made into a card: the sheet asks you to sign in", { tag: "@quick" }, async ({ page, open }) => {
  await stubShare(page, "send")
  await open("/patterns")
  await expect(page.locator("[data-soul=garden]")).toBeVisible()
  await page.getByTestId("share-win").click()
  const sheet = page.getByRole("dialog", { name: "Share this win" })
  await expect(sheet.getByTestId("share-signed-out")).toContainText("Sharing is for your own journal.")
  await expect(sheet.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login")
  await expect(sheet.getByTestId("share-card-preview")).toHaveCount(0)
  await expect(sheet.getByRole("button", { name: /Share|Save picture/ })).toHaveCount(0)
  await expectLayout(page, "share-sheet-signed-out")
  expect(await shared(page)).toHaveLength(0)
})
