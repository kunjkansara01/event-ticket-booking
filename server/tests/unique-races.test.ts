import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { closePool, ensureSchema, truncateAll, waitForLockWaiters } from "./helpers/db.js";
import { createAdmin } from "./helpers/auth.js";
import { eventPayload } from "./helpers/events.js";

/**
 * Finding 18: register and event create check for a duplicate first, then INSERT. Two requests
 * can both pass the check; the loser's INSERT then hits the UNIQUE index. That must come back
 * as the same specific 409 the pre-check gives, not a generic conflict.
 *
 * To make the race certain, an open transaction inserts the same email/code without
 * committing: the API's pre-check cannot see it, its INSERT waits on the unique index, and
 * the holder's COMMIT turns that wait into a unique violation.
 */
const app = buildApp({ authRateLimit: { windowMs: 60_000, limit: 1000 } });

beforeAll(ensureSchema);
beforeEach(truncateAll);
afterAll(closePool);

async function raceAgainstUncommitted(insertSql: string, params: unknown[], fire: () => Promise<request.Response>) {
  const holder = await pool.connect();
  try {
    await holder.query("BEGIN");
    await holder.query(insertSql, params);
    const pending = fire().then((res) => res); // supertest only sends once .then() is called
    await waitForLockWaiters(1);
    await holder.query("COMMIT");
    return await pending;
  } catch (err) {
    await holder.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    holder.release();
  }
}

describe("unique-violation races", () => {
  it("register: losing the race on an email is 409 EMAIL_TAKEN", async () => {
    const res = await raceAgainstUncommitted(
      "INSERT INTO users (name, email, password_hash) VALUES ('Racer', $1, 'x')",
      ["race@example.com"],
      () =>
        request(app)
          .post("/api/auth/register")
          .send({ name: "Second", email: "race@example.com", password: "password-123" })
    );
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("create event: losing the race on a code is 409 EVENT_CODE_TAKEN", async () => {
    const admin = await createAdmin();
    const payload = eventPayload({ eventCode: "RACE-1" });
    const res = await raceAgainstUncommitted(
      `INSERT INTO events (event_code, name, venue, category, starts_at, price, seats_available)
       VALUES ($1, 'Holder', 'Venue', 'concert', now() + interval '1 day', 10, 10)`,
      ["RACE-1"],
      () => request(app).post("/api/events").set("Authorization", `Bearer ${admin.token}`).send(payload)
    );
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EVENT_CODE_TAKEN");
  });

  it("update event: losing the race on a code is 409 EVENT_CODE_TAKEN", async () => {
    const admin = await createAdmin();
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send(eventPayload());
    const res = await raceAgainstUncommitted(
      `INSERT INTO events (event_code, name, venue, category, starts_at, price, seats_available)
       VALUES ($1, 'Holder', 'Venue', 'concert', now() + interval '1 day', 10, 10)`,
      ["RACE-2"],
      () =>
        request(app)
          .put(`/api/events/${created.body.event.id}`)
          .set("Authorization", `Bearer ${admin.token}`)
          .send({ eventCode: "RACE-2" })
    );
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EVENT_CODE_TAKEN");
  });
});
