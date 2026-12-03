import { defineConfig } from "vitest/config";

const exclude = ["**/node_modules/**", "**/dist/**", ".loop/**", ".superpowers/**"];
// Demo wrappers all start the dev server on strict port 55330, so their files run one at a time.
const demos = "scripts/demo-*.test.ts";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["**/*.test.{ts,tsx}"], exclude: [...exclude, demos] } },
      { test: { name: "demos", include: [demos], exclude, fileParallelism: false } },
    ],
  },
});
