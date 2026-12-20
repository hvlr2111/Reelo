import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  createPost,
  loginThroughUi,
  registerUser,
  testPassword,
  installCloudinaryInterceptors,
} from "./helpers";

test("register, log out, and log back in", async ({ page }) => {
  const username = `signup_${Date.now()}`;
  const email = `${username}@e2e.reelo.test`;

  await page.goto("/register");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email").fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(testPassword);
  await page.getByLabel("Confirm password").fill(testPassword);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();

  await page.getByRole("button", { name: /Open account menu/ }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email").fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(testPassword);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
});

test("redirects protected pages to login when logged out", async ({ page }) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("creates a post with an image and hashtag and sees it on profile and Following", async ({
  page,
}) => {
  const user = await registerUser(page.request);
  await installCloudinaryInterceptors(page);
  await page.goto("/create");
  await page
    .getByLabel("Choose a photo or video", { exact: true })
    .setInputFiles({
      name: "tiny.png",
      mimeType: "image/png",
      buffer: Buffer.from("tiny local upload fixture"),
    });
  await page.getByLabel("Caption").fill("A local upload #e2e_upload");
  await page.getByRole("button", { name: "Share post" }).click();
  await expect(page).toHaveURL(/\/p\/[^/]+$/);
  await expect(page.getByText("A local upload")).toBeVisible();
  await expect(page.getByRole("link", { name: "#e2e_upload" })).toBeVisible();

  await page.goto(`/u/${user.username}`);
  await expect(
    page.getByRole("heading", { name: `@${user.username}` }),
  ).toBeVisible();
  await expect(page.getByAltText(`Post by @${user.username}`)).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("A local upload")).toBeVisible();
});

test("following a creator adds their post to the Following feed", async ({
  page,
  request,
}) => {
  const target = await registerUser(request);
  await createPost(request, "Following-feed e2e post");
  await registerUser(page.request);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();

  await page.goto(`/u/${target.username}`);
  await page
    .getByRole("button", { name: `Follow @${target.username}` })
    .click();
  await expect(
    page.getByRole("button", { name: `Unfollow @${target.username}` }),
  ).toBeVisible();

  await page.goto("/");
  await page.getByRole("tab", { name: "Following" }).click();
  await expect(page.getByText("Following-feed e2e post")).toBeVisible();
});

test("likes persist after reload and comments can be added and deleted", async ({
  page,
  request,
}) => {
  await registerUser(request);
  const postId = await createPost(request, "Like and comment e2e post");
  const viewer = await registerUser(page.request);
  await page.goto(`/p/${postId}`);

  await page.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.getByRole("button", { name: "1 likes" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "1 likes" })).toBeVisible();

  await page.getByLabel("Write a comment").fill("Temporary comment");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Temporary comment")).toBeVisible();
  await page
    .getByRole("button", { name: `Delete comment by @${viewer.username}` })
    .click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Temporary comment")).toHaveCount(0);
});

test("receives a live notification after another user likes a post", async ({
  browser,
}) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  try {
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    await registerUser(pageA.request);
    const postId = await createPost(pageA.request, "Realtime owner post");
    await registerUser(pageB.request);
    await pageA.goto("/");
    await expect(pageA.getByRole("heading", { name: "Home" })).toBeVisible();
    await pageB.goto(`/p/${postId}`);

    const notificationBell = pageA.getByRole("button", {
      name: "Notifications, 0 unread",
    });
    await expect(notificationBell).toBeVisible();
    await pageB.getByRole("button", { name: "Like", exact: true }).click();
    await expect(
      pageA.getByRole("button", { name: "Notifications, 1 unread" }),
    ).toBeVisible();
  } finally {
    await contextA.close();
    await contextB.close();
  }
});

test("searches for users and hashtags with keyboard navigation", async ({
  page,
  request,
}) => {
  const target = await registerUser(request);
  await createPost(request, "Searchable #e2e_search_tag");
  await registerUser(page.request);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();

  await page.getByRole("button", { name: "Search", exact: true }).click();
  const userSearch = page.getByRole("combobox");
  await userSearch.fill(target.username);
  await expect(
    page.getByRole("option", {
      name: new RegExp(`^${target.username}\\s@`),
    }),
  ).toBeVisible();
  await userSearch.press("ArrowDown");
  await expect(userSearch).toHaveAttribute("aria-activedescendant", /^user-/);
  await userSearch.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/u/${target.username}$`));

  await page.getByRole("button", { name: "Search", exact: true }).click();
  const hashtagSearch = page.getByRole("combobox");
  await hashtagSearch.fill("e2e_search_tag");
  await expect(
    page.getByRole("option", { name: /^#e2e_search_tag\b/ }),
  ).toBeVisible();
  await hashtagSearch.press("ArrowDown");
  await expect(hashtagSearch).toHaveAttribute(
    "aria-activedescendant",
    /^hashtag-/,
  );
  await hashtagSearch.press("Enter");
  await expect(page).toHaveURL(/\/tag\/e2e_search_tag$/);
});

test("theme choice persists after reload", async ({ page }) => {
  await loginThroughUi(page, "alice@e2e.reelo.test");
  await page
    .getByRole("button", { name: "Choose appearance theme" })
    .first()
    .click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("login, home feed, and profile have no serious or critical axe violations", async ({
  page,
}) => {
  await page.goto("/login");
  let violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(
    violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await loginThroughUi(page, "alice@e2e.reelo.test");
  violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(
    violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await page.goto("/u/e2e_alice");
  violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(
    violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
