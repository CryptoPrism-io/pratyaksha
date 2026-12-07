import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"

const open = async (page: Page, url: string) => {
  await page.goto(url)
  await page.getByRole("button", { name: /Journey preview/ }).click()
}

test("the journey preview control is absent without ?gamify=preview", async ({ page }) => {
  await page.goto("/today?gamify=off")
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Journey preview/ })).toHaveCount(0)
})

test("Start then Next day raises the day and karma", async ({ page }) => {
  await open(page, "/today?gamify=preview")
  await page.getByRole("button", { name: "Start a simulated journey" }).click()
  await expect(page.getByTestId("sim-day")).toHaveText("1")
  await expect(page.getByTestId("sim-karma")).toHaveText("70")
  await page.getByRole("button", { name: "Next day" }).click()
  await expect(page.getByTestId("sim-day")).toHaveText("2")
  await expect(page.getByTestId("sim-karma")).toHaveText("90")
  await page.getByRole("button", { name: "Next week" }).click()
  await expect(page.getByTestId("sim-karma")).toHaveText("230")
})

test("day 16 plus answering every open topic opens Krishna", async ({ page }) => {
  await open(page, "/today?gamify=preview")
  await page.getByRole("button", { name: "Start a simulated journey" }).click()
  await page.getByRole("button", { name: "Jump to day…" }).click()
  await page.getByRole("button", { name: "16", exact: true }).click()
  const krishna = page.getByRole("list", { name: "Chat voices" }).getByRole("listitem").filter({ hasText: "krishna" })
  await expect(krishna).toHaveAttribute("data-open", "false")
  await page.getByRole("button", { name: "Answer every open topic" }).click()
  await expect(krishna).toHaveAttribute("data-open", "true")
  await expect(page.getByTestId("sim-karma")).toHaveText("620")
})

test("Stop clears the simulation and a reload shows real data", async ({ page }) => {
  await open(page, "/today?gamify=preview")
  await page.getByRole("button", { name: "Start a simulated journey" }).click()
  await page.getByRole("button", { name: "Stop" }).click()
  await expect(page.getByRole("button", { name: "Start a simulated journey" })).toBeVisible()
  await page.reload()
  await page.getByRole("button", { name: /Journey preview/ }).click()
  await expect(page.getByRole("button", { name: "Start a simulated journey" })).toBeVisible()
  await expect(page.getByTestId("sim-day")).toHaveCount(0)
})
