import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      obsidian: resolve(process.cwd(), "tests/mocks/obsidian.ts"),
      utils: resolve(process.cwd(), "src/utils"),
      commands: resolve(process.cwd(), "src/commands"),
      plugin: resolve(process.cwd(), "src/plugin.ts"),
      settings: resolve(process.cwd(), "src/settings.ts"),
      ui: resolve(process.cwd(), "src/ui"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    clearMocks: true,
    restoreMocks: true,
  },
});