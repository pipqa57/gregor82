import { defineConfig } from "vitest/config";

import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(
        new URL("./apps/web", import.meta.url),
      ),
    },
  },

  test: {
    environment: "node",

    include: [
      "tests/unit/**/*.test.ts",
      "tests/physics/**/*.test.ts",
    ],

    exclude: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "tests/e2e/**",
      "tests/integration/**",
    ],

    testTimeout: 30000,

    hookTimeout: 30000,

    restoreMocks: true,

    clearMocks: true,
  },
});
