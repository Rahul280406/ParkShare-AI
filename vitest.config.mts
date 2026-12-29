import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve("."), "server-only": path.resolve("tests/empty.ts") } },
  test: { include: ["tests/{unit,db}/**/*.test.ts"], testTimeout: 30000, hookTimeout: 60000 },
});
