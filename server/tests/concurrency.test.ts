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
