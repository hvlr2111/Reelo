import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const apiUrl = "http://127.0.0.1:3000";
export const testPassword = "Password123!";

export async function registerUser(
  request: APIRequestContext,
  username?: string,
): Promise<{ id: string; username: string; email: string }> {
  const unique = randomUUID().replace(/-/g, "").slice(0, 12);
  const user = {
    username: username ?? `test_${unique}`,
    email: `test_${unique}@e2e.reelo.test`,
    password: testPassword,
  };
  const response = await request.post(`${apiUrl}/auth/register`, {
    data: user,
  });
  expect(response.status()).toBe(201);
  const body = (await response.json()) as {
    user: { id: string; username: string };
  };
  return { ...body.user, email: user.email };
}

export async function createPost(
  request: APIRequestContext,
  caption: string,
  mediaKey = `e2e_${randomUUID().replace(/-/g, "").slice(0, 12)}`,
): Promise<string> {
  const response = await request.post(`${apiUrl}/posts`, {
    data: {
      publicId: `reelo/posts/${mediaKey}`,
      mediaUrl: `https://res.cloudinary.com/test-cloud/image/upload/v1/reelo/posts/${mediaKey}.png`,
      mediaType: "IMAGE",
      width: 32,
      height: 32,
      caption,
    },
  });
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { post: { id: string } };
  return body.post.id;
}

export async function loginThroughUi(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(testPassword);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
}

export async function installCloudinaryInterceptors(page: Page): Promise<void> {
  await page.route("**/uploads/sign", async (route) => {
    const timestamp = Math.floor(Date.now() / 1000);
    await route.fulfill({
      json: {
        cloudName: "test-cloud",
        apiKey: "test-key",
        timestamp,
        signature: "test-signature",
        folder: "reelo/posts",
        resourceType: "image",
        uploadUrl: "https://api.cloudinary.com/v1_1/test-cloud/image/upload",
        params: {
          timestamp,
          folder: "reelo/posts",
          upload_preset: "reelo_images",
          allowed_formats: "jpg,jpeg,png,webp,gif",
        },
      },
    });
  });
  await page.route("https://api.cloudinary.com/**", async (route) => {
    await route.fulfill({
      headers: {
        "access-control-allow-origin": "http://127.0.0.1:5173",
        "access-control-allow-credentials": "true",
      },
      json: {
        secure_url:
          "https://res.cloudinary.com/test-cloud/image/upload/v1/reelo/posts/e2e-upload.png",
        public_id: "reelo/posts/e2e-upload",
        width: 32,
        height: 32,
        resource_type: "image",
      },
    });
  });
  await page.route("https://res.cloudinary.com/**", async (route) => {
    await route.fulfill({
      path: "e2e/fixtures/tiny.svg",
      contentType: "image/svg+xml",
    });
  });
}
