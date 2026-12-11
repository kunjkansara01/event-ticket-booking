import { beforeAll, beforeEach, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { ensureSchema, truncateAll, closePool } from "./helpers/db.js";
import { createAdmin, createUser } from "./helpers/auth.js";
import { eventPayload } from "./helpers/events.js";

const app = buildApp();

beforeAll(ensureSchema);
beforeEach(truncateAll);
afterAll(closePool);

describe("concurrent bookings", () => {
  it("never oversells: 20 parallel bookings against 10 seats yield exactly 10 confirmations", async () => {
    const admin = await createAdmin();
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send(eventPayload({ seatsAvailable: 10 }));
    const eventId = created.body.event.id as string;

    const users = await Promise.all(Array.from({ length: 20 }, () => createUser()));
    const results = await Promise.all(
      users.map((u) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set("Authorization", `Bearer ${u.token}`)
          .send({ tickets: 1 })
      )
    );

    const confirmed = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 400);

    expect(confirmed).toHaveLength(10);
    expect(rejected).toHaveLength(10);

    const { rows } = await pool.query(
      "SELECT seats_available FROM events WHERE id = $1",
      [eventId]
    );
    expect(rows[0].seats_available).toBe(0);

    const { rows: countRows } = await pool.query(
      "SELECT count(*)::int AS n FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
      [eventId]
    );
    expect(countRows[0].n).toBe(10);
  });
});

/** Poll until `n` sessions in this database are waiting on a lock (or fail after 10 s). */
async function waitForLockWaiters(n: number): Promise<void> {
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

describe("concurrent cancellations", () => {
  it("8 parallel cancels of one booking: exactly one succeeds and seats are restored once", async () => {
    const admin = await createAdmin();
    const owner = await createUser();
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send(eventPayload({ seatsAvailable: 10 }));
    const eventId = created.body.event.id as string;
    const booked = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ tickets: 2 });
    const bookingId = booked.body.booking.id as string;

    // Force a real overlap: hold the event row so every cancel has started its transaction
    // and is blocked on a lock before any can finish. Without the booking row lock
    // (SELECT … FOR UPDATE) all 8 would read "confirmed" here and each restore the seats.
    const holder = await pool.connect();
    let results: request.Response[];
    try {
      await holder.query("BEGIN");
      await holder.query("SELECT 1 FROM events WHERE id = $1 FOR UPDATE", [eventId]);
      const inFlight = Promise.all(
        Array.from({ length: 8 }, () =>
          request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${owner.token}`)
            .then((r) => r)
        )
      );
      await waitForLockWaiters(8);
      await holder.query("COMMIT");
      results = await inFlight;
    } finally {
      holder.release();
    }

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const rejected = results.filter((r) => r.status !== 200);
    expect(rejected).toHaveLength(7);
    for (const r of rejected) {
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe("ALREADY_CANCELLED");
    }

    const { rows } = await pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
    expect(rows[0].seats_available).toBe(10);
  });
});
