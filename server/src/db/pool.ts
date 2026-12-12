import pg from "pg";
import { config } from "../config.js";

export const pool = new pg.Pool({ connectionString: config.databaseUrl });

/**
 * Run `fn` inside a transaction; rolls back on any error and rethrows that error. If the
 * ROLLBACK itself fails, the original error still wins (it is the one worth reporting) and
 * the connection is destroyed rather than returned to the pool in an unknown state.
 */
export async function withTransaction<T>(
  fn: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {
      broken = true;
    });
    throw err;
  } finally {
    client.release(broken || undefined);
  }
}
