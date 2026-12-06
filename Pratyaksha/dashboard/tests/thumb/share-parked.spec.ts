import { test, expect } from "./helpers"

/*
 * Public pages are parked. Without the per-device switch, Profile has no "Public page" section, no
 * public-page request is made, and every /u/<handle> address reads as "no public page here".
 */
test("without the switch, Profile shows badges but nothing about a public page", async ({ page, open, api }) => {
  await open("/profile")
  await expect(page.getByRole("heading", { name: "Badges" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Public page" })).toHaveCount(0)
  expect(api.calls.filter((c) => c.path.includes("public"))).toEqual([])
})

test("without the switch, a /u/ address fetches nothing and says there is no page", async ({ page, open, api }) => {
  await open("/u/quiet-river")
  await expect(page.getByRole("heading", { name: "There is no public page here." })).toBeVisible()
  expect(api.calls.filter((c) => c.path.includes("public"))).toEqual([])
})
