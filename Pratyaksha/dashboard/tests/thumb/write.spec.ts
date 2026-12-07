import { test, expect, settle, expectLayout, record, daysAgo, UID } from "./helpers"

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
  test("full analysis shows What I heard with type, mood, summary and next step", { tag: "@quick" }, async ({ page, open, api }) => {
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
    await expectLayout(page, "write-sheet-pending")
  })

  test("a 500 keeps the entry on this phone and says it will be sent, without claiming offline", async ({ page, open, api }) => {
    api.entries = [record({ id: "a", date: daysAgo(1) })]
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ status: 500, json: { success: false, error: "boom" } })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page, "Keep these words.")
    const sheet = page.getByRole("dialog")
    await expect(sheet).toContainText("Saved on this phone")
    await expect(sheet).toContainText("sent automatically")
    await expect(sheet).not.toContainText(/offline/i)
    await page.getByRole("button", { name: "Done" }).click()
    await expect(page).toHaveURL(/\/journal/)
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toContainText(/1 entry saved on this device/)
  })

  test("a 4xx error keeps the text and offers Retry", { tag: "@quick" }, async ({ page, open, api }) => {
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

  test("a network abort saves to the device; the Journal backlog counts it", { tag: "@quick" }, async ({ page, open, api }) => {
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
    await expect(page.getByRole("dialog")).toContainText("Saved on this phone")
    await expect(page.getByRole("dialog")).not.toContainText(/offline/i)
    await page.getByRole("button", { name: "Done" }).click()
    await expect(page).toHaveURL(/\/journal/)
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toContainText(/1 entry saved on this device/)
    await expectLayout(page, "journal-backlog-device")
  })

  test("a chosen prompt shows above the text, is replaced by the next, and is not saved into the entry", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ json: processed() })
        return true
      }
    }
    await open("/write")
    await settle(page)
    const save = page.getByRole("button", { name: "Save", exact: true })
    const box = page.getByLabel("Your entry")
    const prompt = page.locator("#write-prompt")
    await page.getByRole("button", { name: "Morning" }).click()
    await expect(prompt).toContainText("How am I feeling this morning?")
    await expect(box).toHaveValue("")
    await expect(save).toBeDisabled()
    await page.getByRole("button", { name: "Goals" }).click()
    await expect(prompt).toContainText("Goal I'm reflecting on:")
    await expect(prompt).not.toContainText("this morning")
    await box.fill("Ship the writing screen.")
    await expect(save).toBeEnabled()
    await save.click()
    await expect(page.getByRole("dialog")).toContainText("What I heard")
    const post = api.calls.find((c) => c.path === "/api/process-entry")
    expect((post?.body as { text: string }).text).toBe("Ship the writing screen.")
  })

  test("a prompt from a link shows as a dismissible line, not as text", async ({ page, open }) => {
    await open("/write?prompt=" + encodeURIComponent("What drained you today?"))
    await settle(page)
    await expect(page.locator("#write-prompt")).toHaveText("What drained you today?")
    // An everyday prompt is a quiet sans line; the serif is kept for Soul Mapping questions.
    expect(await page.locator("#write-prompt").evaluate((el) => getComputedStyle(el).fontFamily)).not.toMatch(/Newsreader/)
    await expect(page.getByLabel("Your entry")).toHaveValue("")
    await expect(page).not.toHaveURL(/prompt=/)
    await page.getByRole("button", { name: "Remove prompt" }).click()
    await expect(page.locator("#write-prompt")).toHaveCount(0)
  })

  test("an old draft holding prompt text is kept, and Save waits for the person's own words", async ({ page, open }) => {
    await page.addInitScript((uid) => {
      localStorage.setItem(`becoming.writeDraft:${uid}`, "How am I feeling this morning?\n\n")
    }, UID)
    await open("/write")
    await settle(page)
    const box = page.getByLabel("Your entry")
    await expect(box).toHaveValue(/How am I feeling this morning\?/)
    const save = page.getByRole("button", { name: "Save", exact: true })
    await expect(save).toBeDisabled()
    await box.press("End")
    await box.type("Rested.")
    await expect(save).toBeEnabled()
  })

  test("Back closes the More prompts sheet and stays on Write", async ({ page, open }) => {
    await open("/today")
    await settle(page)
    await open("/write")
    await settle(page)
    await page.getByRole("button", { name: "More", exact: true }).click()
    await expect(page.getByRole("dialog", { name: "Pick a prompt" })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(page).toHaveURL(/\/write/)
    await page.getByRole("button", { name: "More", exact: true }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => history.state?.becomingSheet ?? null)).toBeNull()
    await page.goBack()
    await expect(page).toHaveURL(/\/today/)
  })

  test("Back closes the result sheet and leaves an empty page to write another", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ json: processed() })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await writeAndSave(page)
    await expect(page.getByRole("dialog")).toContainText("What I heard")
    await page.goBack()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(page).toHaveURL(/\/write/)
    await expect(page.getByLabel("Your entry")).toHaveValue("")
  })
})
