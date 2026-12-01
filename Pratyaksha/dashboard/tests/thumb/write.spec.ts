import { test, expect, settle, expectLayout, record, daysAgo, tabBar } from "./helpers"

test.use({ signedIn: true })

const processed = (id = "new1") => ({
  success: true,
  entry: { id, fields: { Type: "Reflection" } },
  processing: {
    intent: { type: "Reflection", name: "A quiet morning", snapshot: "Quiet start", format: "Quick Log", isConsolidated: false },
    emotion: { inferredMode: "Hopeful", inferredEnergy: "Medium", energyShape: "Rising", sentimentAI: "Positive" },
    themes: { themeTagsAI: ["rest", "morning"], contradiction: null, loops: null },
    insights: { summaryAI: "You felt rested and looked forward to the day.", actionableInsightsAI: "Keep it up", nextAction: "Plan one small thing for tomorrow" },
  },
})

async function writeAndSave(page: import("@playwright/test").Page, text = "I slept well and feel ready.") {
  await page.getByLabel("Your entry").fill(text)
  await page.getByRole("button", { name: "Save", exact: true }).click()
}

test.describe("signed in: Write", () => {
  test("full analysis shows What I heard with type, mood, summary and next step", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ json: processed() })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page)
    const sheet = page.getByRole("dialog")
    await expect(sheet).toContainText("What I heard")
    await expect(sheet).toContainText("Type: Reflection")
    await expect(sheet).toContainText("Mood: Hopeful")
    await expect(sheet).toContainText("You felt rested and looked forward to the day.")
    await expect(sheet).toContainText("Plan one small thing for tomorrow")
    const post = api.calls.find((c) => c.path === "/api/process-entry")
    expect(post?.body).toMatchObject({ text: "I slept well and feel ready.", userId: "thumb-e2e-user" })
    await page.waitForTimeout(800)
    await expectLayout(page, "write-sheet-analysed")
  })

  test("pending reply shows the honest analysis-will-follow sheet and no invented mood", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ json: { success: true, pending: true, entry: { id: "p1", fields: {} } } })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page)
    const sheet = page.getByRole("dialog")
    await expect(sheet).toContainText("Analysis will follow")
    await expect(sheet).not.toContainText(/Mood:|Type:/)
    await page.waitForTimeout(800)
    await expectLayout(page, "write-sheet-pending")
  })

  test("a 500 keeps the text and offers Retry, which sends again", async ({ page, open, api }) => {
    let calls = 0
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        calls++
        await route.fulfill(calls === 1 ? { status: 500, json: { success: false, error: "boom" } } : { json: processed() })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page, "Keep these words.")
    // A 500 is treated as "server unreachable": the words go to the device and the sheet says so.
    await expect(page.getByRole("dialog").or(page.getByRole("button", { name: "Retry" }))).toBeVisible()
    const retry = page.getByRole("button", { name: "Retry" })
    if (await retry.count()) {
      await expect(page.getByLabel("Your entry")).toHaveValue("Keep these words.")
      await retry.click()
      await expect(page.getByRole("dialog")).toContainText("What I heard")
    } else {
      test.info().annotations.push({ type: "finding", description: "500 on process-entry shows the saved-on-device sheet, not a Retry; textarea cleared" })
      await page.screenshot({ path: "tests/thumb/shots/write-500.png" })
      throw new Error("500 reply did not keep the text and offer Retry (saw the device-saved sheet instead)")
    }
  })

  test("a 4xx error keeps the text and offers Retry", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ status: 400, json: { success: false, error: "bad" } })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page, "Keep these words.")
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible()
    await expect(page.getByLabel("Your entry")).toHaveValue("Keep these words.")
    await expectLayout(page, "write-error")
  })

  test("a network abort saves to the device; the Journal backlog counts it", async ({ page, open, api }) => {
    api.entries = [record({ id: "a", date: daysAgo(1) })]
    let abort = true
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry" && abort) {
        await route.abort("connectionrefused")
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page, "Offline words")
    await expect(page.getByRole("dialog")).toContainText("Kept on this device")
    await page.getByRole("button", { name: "Done" }).click()
    await expect(page).toHaveURL(/\/journal/)
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toContainText(/1 entry saved on this device/)
    await expectLayout(page, "journal-backlog-device")
  })
})
