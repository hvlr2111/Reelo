import { config } from "dotenv";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { assertTestDatabaseUrl } from "./apps/api/src/test/databaseSafety";

config({ path: resolve(process.cwd(), "apps/api/.env.test"), override: false });

if (process.env.NODE_ENV !== "test") {
  process.env.NODE_ENV = "test";
}
process.env.DATABASE_URL_UNPOOLED ??= process.env.DATABASE_URL;
assertTestDatabaseUrl(process.env.DATABASE_URL);
assertTestDatabaseUrl(process.env.DATABASE_URL_UNPOOLED);
process.env.JWT_SECRET ??= "test-only-secret-at-least-32-characters";
process.env.CLIENT_ORIGIN ??= "http://127.0.0.1:5173";
process.env.CLOUDINARY_CLOUD_NAME ??= "test-cloud";
process.env.CLOUDINARY_API_KEY ??= "test-key";
process.env.CLOUDINARY_API_SECRET ??= "test-secret";
process.env.CLOUDINARY_IMAGE_UPLOAD_PRESET ??= "reelo_images";
process.env.CLOUDINARY_VIDEO_UPLOAD_PRESET ??= "reelo_videos";
process.env.REELO_TEST_DATABASE = "1";
process.env.VITE_API_URL = "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/globalSetup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: "**/mobile.spec.ts",
    },
    {
      name: "mobile-chromium",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
      testMatch: "**/mobile.spec.ts",
    },
  ],
  webServer: [
    {
      command: "npm run dev --workspace @reelo/api",
      url: "http://127.0.0.1:3000/health",
      reuseExistingServer: false,
      timeout: 120_000,
      env: process.env,
    },
    {
      command:
        "npm run dev --workspace @reelo/web -- --host 127.0.0.1 --port 5173",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
      timeout: 120_000,
      env: process.env,
    },
  ],
});
