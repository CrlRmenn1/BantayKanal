import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  // The experimental file cache made the first run after an edit fail intermittently.
  test: { include: ["lib/**/*.test.ts"], fsModuleCache: false },
});
