import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"

const SECTIONS = ["Today", "Journal", "Write", "Patterns", "Chat"]

async function optIn(page: Page) {
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible()
}

test("without the switch a computer gets the new desktop", async ({ page }) => {
  await page.goto("/dashboard")
  await expect(page).toHaveURL(/\/today/)
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible()
})

test("?desktop=new shows the five sections in a sidebar, in the phone's order", async ({ page }) => {
  await optIn(page)
  const links = page.getByRole("navigation", { name: "Main" }).getByRole("link")
  await expect(links).toHaveText(SECTIONS)
})

test("the choice is remembered and every section opens", async ({ page }) => {
  await optIn(page)
  for (const name of SECTIONS) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click()
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
  }
})

test("classic addresses lead to their new homes", async ({ page }) => {
  await optIn(page)
  // The Journal pins the entry it shows into ?entry=
  const homes: [string, RegExp][] = [
    ["/dashboard", /\/today$/],
    ["/logs", /\/write$/],
    ["/logs?view=entries", /\/journal(\?entry=[^&]+)?$/],
    ["/insights", /\/patterns\?view=summaries$/],
    ["/compare", /\/patterns\?view=compare$/],
  ]
  for (const [from, to] of homes) {
    await page.goto(from)
    await expect(page).toHaveURL(to)
  }
})

test("?desktop=classic switches back", async ({ page }) => {
  await optIn(page)
  await page.goto("/today?desktop=classic")
  await expect(page).toHaveURL(/\/dashboard/)
  await page.goto("/journal")
  // Classic Logs applies ?view=entries and then clears it from the URL, so check the entries list itself.
  await expect(page).toHaveURL(/\/logs/)
  await expect(page.getByRole("textbox", { name: "Search entries" })).toBeVisible()
})
