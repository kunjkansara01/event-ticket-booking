import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Tests share one Postgres database; run files sequentially so
    // truncation in one file never races another file's inserts.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/index.ts", "src/db/seed.ts"],
      reporter: ["text", "html"]
    }
  }
});
