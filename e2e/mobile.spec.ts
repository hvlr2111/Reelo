import { expect, test } from "@playwright/test";
import { registerUser } from "./helpers";

test("mobile bottom navigation is visible and routes to Search", async ({
  page,
}) => {
  await registerUser(page.request);
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Search" }).click();
  await expect(page.getByRole("heading", { name: "Search" })).toBeVisible();
  await expect(page.getByRole("combobox")).toBeFocused();
});
