import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { closePool, ensureSchema, truncateAll } from "./helpers/db.js";
import { createUser } from "./helpers/auth.js";
import { insertEvent } from "./helpers/events.js";

/**
 * Finding 24: "has the event started?" must be answered by one clock. Listings use the
 * database's now(); booking and cancelling used the API server's Date.now(). With the two
 * clocks apart, an event could be hidden as started yet still bookable (or the reverse).
 * Here the API's clock runs 2 hours behind the database's.
 */
const app = buildApp();
const HOUR = 3_600_000;

beforeAll(ensureSchema);
beforeEach(truncateAll);
afterEach(() => vi.restoreAllMocks());
afterAll(closePool);

const skewAppClock = () => {
  const real = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(real - 2 * HOUR);
};

const startedHalfAnHourAgo = (id: string) =>
  pool.query("UPDATE events SET starts_at = now() - interval '30 minutes' WHERE id = $1", [id]);

describe("the database clock decides whether an event has started", () => {
  it("refuses to book an event that started by the database's clock", async () => {
    const user = await createUser();
    const eventId = await insertEvent({ seatsAvailable: 10 });
    await startedHalfAnHourAgo(eventId);
    skewAppClock();

    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EVENT_STARTED");
    const { rows } = await pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
    expect(rows[0].seats_available).toBe(10);
  });

  it("refuses to cancel once the event started by the database's clock", async () => {
    const user = await createUser();
    const eventId = await insertEvent({ startsAt: new Date(Date.now() + HOUR).toISOString() });
    const booked = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ tickets: 2 });
    expect(booked.status).toBe(201);
    await startedHalfAnHourAgo(eventId);
    skewAppClock();

    const res = await request(app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EVENT_STARTED");
  });
});
