import { defineConfig } from "vitest/config";

const exclude = ["**/node_modules/**", "**/dist/**", ".loop/**", ".superpowers/**"];
// Demo wrappers all start the dev server on strict port 55330, so their files run one at a time.
const demos = "scripts/demo-*.test.ts";
// The full suite runs DB, e2e and loop tests side by side; the 5 s default failed the Phase 3 gate at 5.1 s.
const testTimeout = 20_000;

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["**/*.test.{ts,tsx}"], exclude: [...exclude, demos], testTimeout } },
      { test: { name: "demos", include: [demos], exclude, fileParallelism: false, testTimeout } },
    ],
  },
});
