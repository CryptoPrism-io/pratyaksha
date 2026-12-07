import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { still } from "../support/ready"
import fs from "node:fs"
import { record, weekEntries, UID } from "../thumb/helpers"

/** Share cards on a computer: a dialog, and where there is no share sheet the picture is saved instead. */

async function signedIn(page: Page, entries: Record<string, unknown>[], share: "none" | "send" = "none") {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === "/api/process-entry") return route.fulfill({ json: { success: true, entry: { id: "new1", fields: { Type: "Reflection" } } } })
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(
    ({ uid, share }) => {
      try {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        localStorage.setItem(
          "pratyaksha-test-user",
          JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
        )
      } catch {
        /* storage blocked */
      }
      const w = window as unknown as { __shared: string[] }
      w.__shared = []
      if (share === "none") {
        Object.defineProperty(navigator, "share", { value: undefined, configurable: true })
        Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true })
      } else {
        Object.defineProperty(navigator, "canShare", { value: (d?: ShareData) => Boolean(d?.files?.length), configurable: true })
        Object.defineProperty(navigator, "share", { value: async (d: ShareData) => void w.__shared.push(d.files![0].name), configurable: true })
      }
    },
    { uid: UID, share },
  )
}

async function openWeekCard(page: Page) {
  await page.goto("/patterns?desktop=new")
  // The garden is drawn only once the journal has loaded.
  await expect(page.getByTestId("week-garden")).toBeVisible()
  await page.getByRole("button", { name: "Share this week" }).click()
  const dialog = page.getByRole("dialog", { name: "Share this win" })
  await expect(dialog.getByTestId("share-card-preview")).toBeVisible()
  return dialog
}

/** Width and height from a PNG file's header. */
function pngSize(file: string) {
  const bytes = fs.readFileSync(file)
  expect(bytes.subarray(1, 4).toString()).toBe("PNG")
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bytes: bytes.length }
}

async function savePicture(page: Page, dialog: ReturnType<Page["getByRole"]>) {
  const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Save picture" }).click()])
  expect(download.suggestedFilename()).toBe("becoming-win.png")
  return pngSize(await download.path())
}

test("with no share sheet, Save picture is the main action and downloads a 1080 by 1350 picture", async ({ page }) => {
  await signedIn(page, weekEntries())
  const dialog = await openWeekCard(page)
  await expect(dialog.getByRole("button", { name: "Share", exact: true })).toHaveCount(0)
  await expect(dialog.getByRole("button", { name: "Copy link" })).toBeVisible()
  await expect(dialog.getByRole("img")).toHaveAccessibleName(/Three entries so far this week/)

  const feed = await savePicture(page, dialog)
  expect(feed).toMatchObject({ width: 1080, height: 1350 })
  expect(feed.bytes).toBeGreaterThan(10_000)
  await expect(dialog.getByText("The picture is saved on this device.")).toBeVisible()
  await expect(dialog.getByText('The "Shared a win" badge is yours.')).toBeVisible()

  await dialog.getByRole("radio", { name: "For a story" }).click()
  await expect(dialog.getByTestId("share-card-preview")).toHaveAttribute("data-format", "story")
  expect(await savePicture(page, dialog)).toMatchObject({ width: 1080, height: 1920 })
  await expect(dialog.getByTestId("share-badge-earned")).toHaveCount(1)
})

test("the words are drawn in the picture, not only in the preview", async ({ page }) => {
  await signedIn(page, weekEntries())
  const dialog = await openWeekCard(page)
  const plain = await savePicture(page, dialog)
  await dialog.getByLabel(/Add a line of your own/).fill("One page at a time, and it adds up to something.")
  await expect(dialog.getByTestId("share-card-preview")).toContainText("One page at a time")
  const withLine = await savePicture(page, dialog)
  // More ink on the paper is a bigger file.
  expect(withLine.bytes).toBeGreaterThan(plain.bytes + 2_000)
})

test("Copy link copies the app's address and earns nothing", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await signedIn(page, weekEntries())
  const dialog = await openWeekCard(page)
  await dialog.getByRole("button", { name: "Copy link" }).click()
  await expect(dialog.getByText("Link copied.")).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://ai-becoming.web.app")
  await expect(dialog.getByTestId("share-badge-earned")).toHaveCount(0)
  expect(await page.evaluate((uid) => localStorage.getItem(`becoming.share.v1:${uid}`), UID)).toBeNull()
})

test("where the browser can share files, Share is the main action and hands over the picture", async ({ page }) => {
  await signedIn(page, weekEntries(), "send")
  const dialog = await openWeekCard(page)
  await expect(dialog.getByRole("button", { name: "Copy link" })).toHaveCount(0)
  await dialog.getByRole("button", { name: "Share", exact: true }).click()
  await expect(dialog.getByText("Your card is on its way.")).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __shared: string[] }).__shared)).toEqual(["becoming-win.png"])
})

test("the selected week is the one shared, every control is labelled and large enough, and Escape closes", async ({ page }) => {
  const lastWeek = new Date()
  lastWeek.setDate(lastWeek.getDate() - ((lastWeek.getDay() + 6) % 7) - 3)
  await signedIn(page, [...weekEntries(), record({ id: "x1", date: lastWeek }), record({ id: "x2", date: lastWeek })])
  await page.goto("/patterns?desktop=new")
  const garden = page.getByTestId("week-garden")
  await garden.getByRole("button", { name: /^Last week/ }).click()
  await page.getByRole("button", { name: "Share last week" }).click()
  const dialog = page.getByRole("dialog", { name: "Share this win" })
  await expect(dialog.getByRole("img")).toHaveAccessibleName(/A week of \d+ entries/)

  const small = await dialog.evaluate((el) =>
    [...el.querySelectorAll("button, input, a[href]")]
      .map((c) => ({ text: (c as HTMLElement).innerText || c.getAttribute("aria-label") || c.id, box: c.getBoundingClientRect() }))
      .filter((c) => c.box.height < 32 || c.box.width < 32 || !c.text)
      .map((c) => `${c.text} ${Math.round(c.box.width)}x${Math.round(c.box.height)}`),
  )
  expect(small).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)
})

test("the first entry ever offers its card under the saved result", async ({ page }) => {
  await signedIn(page, [])
  // The win is only worked out from a loaded journal.
  const journal = page.waitForResponse((r) => r.url().includes("/api/entries"))
  await page.goto("/write?desktop=new")
  await journal
  await still(page)
  await page.getByLabel("Your entry").fill("I slept well and feel ready for the day.")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await page.getByRole("button", { name: "Share this win" }).click()
  const preview = page.getByRole("dialog", { name: "Share this win" }).getByTestId("share-card-preview")
  await expect(preview).toContainText("My first page")
  await expect(preview).not.toContainText("slept")
})

test("signed out, the dialog explains and offers Sign in; no card is made", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
    } catch {
      /* storage blocked */
    }
  })
  await page.goto("/patterns?desktop=new")
  await expect(page.getByTestId("week-garden")).toBeVisible()
  await page.getByTestId("share-win").click()
  const dialog = page.getByRole("dialog", { name: "Share this win" })
  await expect(dialog).toContainText("Sharing is for your own journal. This is the demo journal, so there is no card to send.")
  await expect(dialog.getByRole("link", { name: "Sign in" })).toBeVisible()
  await expect(dialog.getByTestId("share-card-preview")).toHaveCount(0)
})
