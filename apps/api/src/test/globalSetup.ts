import { config } from "dotenv";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { assertTestDatabaseUrl } from "./databaseSafety";

export default function globalSetup(): void {
  config({ path: resolve(process.cwd(), ".env.test"), override: false });
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL ??=
    "postgresql://reelo_test:reelo_test@127.0.0.1:5433/reelo_test?schema=public";
  process.env.DATABASE_URL_UNPOOLED ??= process.env.DATABASE_URL;
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  assertTestDatabaseUrl(process.env.DATABASE_URL_UNPOOLED);

  if (
    process.env.REELO_TEST_DATABASE !== "1" ||
    process.env.REELO_MIGRATIONS_DEPLOYED === "1"
  ) {
    return;
  }

  const prismaCli = resolve(
    process.cwd(),
    "../..",
    "node_modules/prisma/build/index.js",
  );
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
  });
}
