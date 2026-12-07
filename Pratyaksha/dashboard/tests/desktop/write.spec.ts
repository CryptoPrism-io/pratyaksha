import { type Page } from "@playwright/test"
import { test as base, expect } from "../support/quiet"

const UID = "desktop-e2e-user"

interface Call {
  method: string
  path: string
  body: unknown
}

interface SaveReply {
  status: number
  json: unknown
}

interface Fixtures {
  signedIn: boolean
  /** How POST /api/process-entry answers; every other API call gets an empty success. */
  saveReply: SaveReply
  calls: Call[]
  open: (url: string) => Promise<void>
}

const analysed: SaveReply = {
  status: 200,
  json: {
    success: true,
    entry: { id: "new1", fields: { Type: "Reflection" } },
    processing: {
      intent: {
        type: "Reflection",
        name: "A quiet morning",
        snapshot: "Quiet start",
        format: "Quick Log",
        isConsolidated: false,
      },
      emotion: {
        inferredMode: "Hopeful",
        inferredEnergy: "Medium",
        energyShape: "Rising",
        sentimentAI: "Positive",
      },
      themes: { themeTagsAI: ["rest"], contradiction: null, loops: null },
      insights: {
        summaryAI: "You felt rested and looked forward to the day.",
        actionableInsightsAI: "",
        nextAction: "Plan one small thing for tomorrow",
      },
    },
  },
}

const test = base.extend<Fixtures>({
  signedIn: [true, { option: true }],
  saveReply: [analysed, { option: true }],
  calls: async ({ page, saveReply }, use) => {
    const calls: Call[] = []
    await page.route("**/api/**", async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      let body: unknown = null
      try {
        body = req.postDataJSON()
      } catch {
        body = req.postData()
      }
      calls.push({ method: req.method(), path: url.pathname, body })
      if (url.pathname === "/api/process-entry") return route.fulfill(saveReply)
      if (req.method() === "GET" && url.pathname === "/api/entries")
        return route.fulfill({ json: { success: true, entries: [] } })
      return route.fulfill({ json: { success: true } })
    })
    await use(calls)
  },
  open: async ({ page, signedIn, calls: _calls }, use) => {
    await page.addInitScript(
      ({ signedIn, uid }) => {
        try {
          localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
          if (signedIn) {
            localStorage.setItem(
              "pratyaksha-test-user",
              JSON.stringify({
                uid,
                email: "e2e@example.com",
                displayName: "Eli Tester",
                photoURL: null,
                emailVerified: true,
              }),
            )
          }
        } catch {
          /* storage blocked */
        }
      },
      { signedIn, uid: UID },
    )
    await use(async (url) => {
      await page.goto(url + (url.includes("?") ? "&" : "?") + "desktop=new")
      await expect(page.getByRole("heading", { level: 1, name: "Write" })).toBeVisible()
    })
  },
})

const box = (page: Page) => page.getByLabel("Your entry")
const saveButton = (page: Page) => page.getByRole("button", { name: "Save", exact: true })
const savedText = (calls: Call[]) =>
  (
    calls.find((c) => c.path === "/api/process-entry")?.body as {
      text?: string
    } | null
  )?.text

test("Ctrl+Enter saves, and an analysed reply shows What I heard in place", async ({ page, open, calls }) => {
  await open("/write")
  await box(page).fill("I slept well and feel ready.")
  await box(page).press("Control+Enter")
  const result = page.getByRole("region", { name: "What I heard" })
  await expect(result).toContainText("Type: Reflection")
  await expect(result).toContainText("Mood: Hopeful")
  await expect(result).toContainText("You felt rested and looked forward to the day.")
  await expect(result).toContainText("Plan one small thing for tomorrow")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  expect(savedText(calls)).toBe("I slept well and feel ready.")
  await expect(box(page)).toHaveValue("")
  await page.getByRole("button", { name: "Write another" }).click()
  await expect(result).toHaveCount(0)
  await expect(box(page)).toBeFocused()
})

test("pressing Save several times while saving sends one entry", async ({ page, open, calls }) => {
  // The server holds its answer until every press has been made.
  let answer = () => {}
  const pressed = new Promise<void>((resolve) => (answer = resolve))
  await page.route("**/api/process-entry", async (route) => {
    calls.push({ method: "POST", path: "/api/process-entry", body: route.request().postDataJSON() })
    await pressed
    await route.fulfill(analysed)
  })
  await open("/write")
  await box(page).fill("Only once, please.")
  await box(page).press("Control+Enter")
  await box(page).press("Control+Enter")
  await page.getByRole("button", { name: /^Sav/ }).click({ force: true, timeout: 1000 })
  answer()
  await expect(page.getByRole("region", { name: "What I heard" })).toBeVisible()
  expect(calls.filter((c) => c.path === "/api/process-entry")).toHaveLength(1)
})

test.describe("pending reply", () => {
  test.use({
    saveReply: {
      status: 200,
      json: { success: true, pending: true, entry: { id: "p1", fields: {} } },
    },
  })
  test("says the analysis will follow and invents no mood", async ({ page, open }) => {
    await open("/write")
    await box(page).fill("Words for later.")
    await saveButton(page).click()
    const result = page.getByRole("region", {
      name: "Saved. Analysis will follow.",
    })
    await expect(result).toBeVisible()
    await expect(result).not.toContainText(/Mood:|Type:/)
  })
})

test.describe("server error", () => {
  test.use({
    saveReply: { status: 500, json: { success: false, error: "boom" } },
  })
  test("a 500 keeps the words on this computer and says so, without claiming offline", async ({ page, open }) => {
    await open("/write")
    await box(page).fill("Keep these words.")
    await saveButton(page).click()
    const result = page.getByRole("region", { name: "Saved on this computer" })
    await expect(result).toContainText("sent automatically")
    await expect(result).not.toContainText(/offline/i)
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toContainText(
      /1 entry saved on this device/,
    )
  })
})

test("the draft survives a reload", async ({ page, open }) => {
  await open("/write")
  await box(page).fill("Half a thought")
  await expect(page.getByText("Draft saved on this computer")).toBeVisible()
  await page.reload()
  await expect(box(page)).toHaveValue("Half a thought")
})

test("?prompt= shows the prompt above the text and keeps it out of the saved words", async ({ page, open, calls }) => {
  await open("/write?prompt=" + encodeURIComponent("What drained you today?"))
  await expect(page.locator("#write-prompt")).toHaveText("What drained you today?")
  await expect(box(page)).toHaveValue("")
  await expect(page).not.toHaveURL(/prompt=/)
  await box(page).fill("The long meeting.")
  await saveButton(page).click()
  await expect(page.getByRole("region", { name: "What I heard" })).toBeVisible()
  expect(savedText(calls)).toBe("The long meeting.")
})

test.describe("signed out", () => {
  test.use({ signedIn: false })
  test("Save asks to sign in and keeps the text", async ({ page, open, calls }) => {
    await open("/write")
    await box(page).fill("Not signed in yet.")
    await saveButton(page).click()
    await expect(page.getByRole("alert")).toContainText("Sign in to save")
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
    await expect(box(page)).toHaveValue("Not signed in yet.")
    expect(calls.some((c) => c.path === "/api/process-entry")).toBe(false)
  })
})

for (const width of [1100, 1280, 1440]) {
  test(`no horizontal scroll at ${width}px`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 })
    await open("/write")
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
