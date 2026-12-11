import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.js"],
    // reportSlowTests off by default; verbose via `npm run test:verbose`
  },
});
