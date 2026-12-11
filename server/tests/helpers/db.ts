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

/** Poll until `n` sessions in this database are waiting on a lock (or fail after 10 s). */
export async function waitForLockWaiters(n: number): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`
    );
    if (rows[0].n >= n) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`timed out waiting for ${n} lock waiters`);
}
