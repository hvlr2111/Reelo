import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["src/schemas/auth.test.ts", "src/lib/cloudinary.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: [
        "src/components/FollowButton.tsx",
        "src/components/LikeButton.tsx",
        "src/components/PostCard.tsx",
        "src/components/CommentsSheet.tsx",
        "src/components/NotificationBell.tsx",
        "src/components/SearchBar.tsx",
        "src/components/ProtectedRoute.tsx",
        "src/context/ThemeProvider.tsx",
        "src/pages/LoginPage.tsx",
        "src/pages/RegisterPage.tsx",
      ],
      thresholds: { lines: 60 },
    },
  },
});
