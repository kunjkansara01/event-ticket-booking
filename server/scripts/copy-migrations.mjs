// Copies the plain-SQL migrations next to the compiled migrate.js (tsc only emits .js),
// so `npm run build && npm start` finds them in dist/db/migrations.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(new URL("../src/db/migrations/", import.meta.url));
const to = fileURLToPath(new URL("../dist/db/migrations/", import.meta.url));

mkdirSync(to, { recursive: true });
const files = readdirSync(from).filter((f) => f.endsWith(".sql"));
for (const file of files) cpSync(from + file, to + file);
console.log(`copied ${files.length} migration(s) to dist/db/migrations`);
