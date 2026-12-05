import { test, expect, tabBar, settle } from "./helpers"

const control = (page: import("@playwright/test").Page) => page.getByRole("button", { name: /Journey preview/ })

test("the journey preview control is absent without ?gamify=preview", async ({ page, open }) => {
  await open("/today?gamify=off")
  await settle(page)
  await expect(tabBar(page)).toBeVisible()
  await expect(control(page)).toHaveCount(0)
})

test("the control sits above the tab bar and Start then Next day raises day and karma", async ({ page, open }) => {
  await open("/today?gamify=preview")
  await settle(page)
  const box = await control(page).boundingBox()
  const bar = await tabBar(page).boundingBox()
  expect(box && bar && box.y + box.height <= bar.y).toBe(true)
  expect(box!.height).toBeGreaterThanOrEqual(44)
  await control(page).click()
  await page.getByRole("button", { name: "Start a simulated journey" }).click()
  await expect(page.getByTestId("sim-karma")).toHaveText("70")
  await page.getByRole("button", { name: "Next day" }).click()
  await expect(page.getByTestId("sim-day")).toHaveText("2")
  await expect(page.getByTestId("sim-karma")).toHaveText("90")
})

test("day 16 plus answering every open topic opens Krishna", async ({ page, open }) => {
  await open("/today?gamify=preview")
  await settle(page)
  await control(page).click()
  await page.getByRole("button", { name: "Start a simulated journey" }).click()
  await page.getByRole("button", { name: "Jump to day…" }).click()
  await page.getByRole("button", { name: "16", exact: true }).click()
  const krishna = page.getByRole("list", { name: "Chat voices" }).getByRole("listitem").filter({ hasText: "krishna" })
  await expect(krishna).toHaveAttribute("data-open", "false")
  await page.getByRole("button", { name: "Answer every open topic" }).click()
  await expect(krishna).toHaveAttribute("data-open", "true")
})

test("Stop clears the simulation and a reload shows real data", async ({ page, open }) => {
  await open("/today?gamify=preview")
  await settle(page)
  await control(page).click()
  await page.getByRole("button", { name: "Start a simulated journey" }).click()
  await page.getByRole("button", { name: "Stop" }).click()
  await page.reload()
  await settle(page)
  await control(page).click()
  await expect(page.getByRole("button", { name: "Start a simulated journey" })).toBeVisible()
  await expect(page.getByTestId("sim-day")).toHaveCount(0)
})
