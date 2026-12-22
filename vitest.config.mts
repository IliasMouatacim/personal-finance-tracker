import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "shared/**/*.test.ts",
      "server/test/**/*.test.ts",
      "src/lib/**/*.test.ts",
    ],
    globalSetup: ["server/test/globalSetup.ts"],
    testTimeout: 15_000,
    hookTimeout: 30_000,
    coverage: {
      include: ["shared/**/*.ts", "server/src/**/*.ts"],
      exclude: [
        "**/*.test.ts",
        "shared/types.ts",
        "server/src/runtime.ts",
        "server/src/seed.ts",
      ],
      thresholds: { lines: 90, functions: 90, branches: 80, statements: 90 },
    },
  },
});
