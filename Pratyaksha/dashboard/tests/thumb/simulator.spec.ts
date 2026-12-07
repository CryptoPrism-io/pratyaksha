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
