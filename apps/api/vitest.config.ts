import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    setupFiles: ["./src/test/setup.ts"],
    globalSetup: ["./src/test/globalSetup.ts"],
    fileParallelism: process.env.REELO_TEST_DATABASE !== "1",
    include: ["src/**/*.test.ts", "prisma/**/*.test.ts"],
    exclude: ["src/schemas/auth.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.ts", "prisma/seedHelpers.ts"],
      exclude: ["src/**/*.test.ts", "src/test/**", "src/index.ts"],
      thresholds: { lines: 70 },
    },
  },
});
