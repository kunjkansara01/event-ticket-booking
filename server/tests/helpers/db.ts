import { migrate } from "../../src/db/migrate.js";
import { pool } from "../../src/db/pool.js";

let migrated = false;

/** Ensure schema exists in the test database (runs once per test process). */
export async function ensureSchema(): Promise<void> {
  if (!migrated) {
    await migrate();
    migrated = true;
  }
}

/** Wipe all data between tests. */
export async function truncateAll(): Promise<void> {
  await pool.query("TRUNCATE bookings, events, users RESTART IDENTITY CASCADE");
}

export async function closePool(): Promise<void> {
  await pool.end();
}
