import { config } from "dotenv";
import { resolve } from "node:path";
import { afterAll, beforeEach, vi } from "vitest";
import { assertTestDatabaseUrl } from "./databaseSafety";

config({ path: resolve(process.cwd(), ".env.test"), override: false });
process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??=
  "postgresql://reelo_test:reelo_test@127.0.0.1:5433/reelo_test?schema=public";
process.env.DATABASE_URL_UNPOOLED ??= process.env.DATABASE_URL;
process.env.JWT_SECRET ??= "test-only-secret-at-least-32-characters";
process.env.CLIENT_ORIGIN ??= "http://127.0.0.1:5173";
process.env.CLOUDINARY_CLOUD_NAME ??= "test-cloud";
process.env.CLOUDINARY_API_KEY ??= "test-key";
process.env.CLOUDINARY_API_SECRET ??= "test-secret";
process.env.CLOUDINARY_IMAGE_UPLOAD_PRESET ??= "reelo_images";
process.env.CLOUDINARY_VIDEO_UPLOAD_PRESET ??= "reelo_videos";
assertTestDatabaseUrl(process.env.DATABASE_URL);
assertTestDatabaseUrl(process.env.DATABASE_URL_UNPOOLED);

const cloudinaryMocks = vi.hoisted(() => ({
  configure: vi.fn(),
  sign: vi.fn(() => "test-signature"),
  upload: vi.fn(),
  destroy: vi.fn(),
  deleteResources: vi.fn(),
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: cloudinaryMocks.configure,
    utils: { api_sign_request: cloudinaryMocks.sign },
    uploader: {
      upload: cloudinaryMocks.upload,
      destroy: cloudinaryMocks.destroy,
    },
    api: { delete_resources_by_tag: cloudinaryMocks.deleteResources },
    url: vi.fn((publicId: string) => publicId),
  },
}));

if (process.env.REELO_TEST_DATABASE === "1") {
  const { resetTestDatabase } = await import("./testDatabase");
  beforeEach(async () => resetTestDatabase());
  afterAll(async () => {
    const { disconnectTestDatabase } = await import("./testDatabase");
    await disconnectTestDatabase();
  });
} else {
  beforeEach(() => undefined);
  afterAll(() => undefined);
}
