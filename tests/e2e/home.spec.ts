import { test, expect } from "@playwright/test";

test.describe("home page", () => {
  test("renders Sentinel impact workbench", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("Sentinel").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Alert queue compression|Suspicious activity queue/i })
    ).toBeVisible();
  });

  test("shows status pills for database", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("DB").first()).toBeVisible();
  });
});
