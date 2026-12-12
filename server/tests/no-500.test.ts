import { beforeAll, beforeEach, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { ensureSchema, truncateAll, closePool } from "./helpers/db.js";
import { createAdmin, createUser } from "./helpers/auth.js";
import { eventPayload } from "./helpers/events.js";

/**
 * Every input the adversarial review found returning HTTP 500 (finding 7), plus close
 * relatives. Bad input is the client's fault: each must come back as a 4xx, never a 500.
 */
const app = buildApp();

let admin: Awaited<ReturnType<typeof createAdmin>>;
let user: Awaited<ReturnType<typeof createUser>>;
let eventId: string;

beforeAll(ensureSchema);
beforeEach(async () => {
  await truncateAll();
  admin = await createAdmin();
  user = await createUser();
  const created = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${admin.token}`)
    .send(eventPayload({ seatsAvailable: 100 }));
  eventId = created.body.event.id;
});
afterAll(closePool);

const asAdmin = () => `Bearer ${admin.token}`;
const asUser = () => `Bearer ${user.token}`;
const INT4_OVER = 3_000_000_000;

type Run = () => Promise<request.Response | request.Response[]>;
/** [label, request(s), whether a 2xx is also acceptable for some responses] */
type Case = [label: string, run: Run, allowSuccess?: boolean];

const cases: Case[] = [
  ["PUT /events/:id with a non-UUID id", () =>
    request(app).put("/api/events/not-a-uuid").set("Authorization", asAdmin()).send({ name: "x" })],
  ["DELETE /events/:id with a non-UUID id", () =>
    request(app).delete("/api/events/not-a-uuid").set("Authorization", asAdmin())],
  ["POST /events/:id/book with a non-UUID id", () =>
    request(app).post("/api/events/not-a-uuid/book").set("Authorization", asUser()).send({ tickets: 1 })],
  ["POST /events/:id/add-seats with a non-UUID id", () =>
    request(app).post("/api/events/not-a-uuid/add-seats").set("Authorization", asAdmin()).send({ seats: 1 })],
  ["POST /bookings/:id/cancel with a non-UUID id", () =>
    request(app).post("/api/bookings/not-a-uuid/cancel").set("Authorization", asUser())],
  ["booking more tickets than an int4 holds", () =>
    request(app).post(`/api/events/${eventId}/book`).set("Authorization", asUser()).send({ tickets: INT4_OVER })],
  ["adding more seats than an int4 holds", () =>
    request(app).post(`/api/events/${eventId}/add-seats`).set("Authorization", asAdmin()).send({ seats: INT4_OVER })],
  ["adding seats so the total overflows an int4", () =>
    request(app).post(`/api/events/${eventId}/add-seats`).set("Authorization", asAdmin()).send({ seats: 2_147_483_647 })],
  ["creating an event priced beyond NUMERIC(10,2)", () =>
    request(app).post("/api/events").set("Authorization", asAdmin()).send(eventPayload({ price: 1e12 }))],
  ["creating an event with more seats than an int4 holds", () =>
    request(app).post("/api/events").set("Authorization", asAdmin()).send(eventPayload({ seatsAvailable: INT4_OVER }))],
  ["a malformed JSON body", () =>
    request(app).post("/api/auth/login").set("Content-Type", "application/json").send('{"email":')],
  ["a JSON body over the 100 kB limit", () =>
    request(app).post("/api/auth/login").set("Content-Type", "application/json")
      .send(JSON.stringify({ email: "a".repeat(120_000), password: "x" }))],
  ["six parallel registrations of one email", () =>
    Promise.all(Array.from({ length: 6 }, () =>
      request(app).post("/api/auth/register").send({ name: "Race", email: "race@example.com", password: "password-123" }))),
    true],
  ["create with an unparseable startsAt", () =>
    request(app).post("/api/events").set("Authorization", asAdmin()).send({ ...eventPayload(), startsAt: "not-a-date" })],
  ["search with an unparseable dateFrom next to a valid dateTo", () =>
    request(app).get("/api/events/search?dateFrom=garbage&dateTo=2030-01-01").set("Authorization", asAdmin())],
  ["search with a non-numeric priceMin next to a priceMax", () =>
    request(app).get("/api/events/search?priceMin=abc&priceMax=10").set("Authorization", asAdmin())],
  // Postgres text can't hold a NUL byte; it rejects one with 22021 before any row is touched.
  ["search with a NUL byte in name", () =>
    request(app).get("/api/events/search?name=Hamlet%00").set("Authorization", asUser())],
  ["search with a NUL byte in venue", () =>
    request(app).get("/api/events/search?venue=%00").set("Authorization", asUser())],
  ["registering with a NUL byte in the name", () =>
    request(app).post("/api/auth/register").send({ name: "Nul\u0000l", email: "nul@example.com", password: "password-123" })],
  ["creating an event with a NUL byte in the name", () =>
    request(app).post("/api/events").set("Authorization", asAdmin()).send(eventPayload({ name: "Gig\u0000" }))],
  ["updating an event with a NUL byte in the venue", () =>
    request(app).put(`/api/events/${eventId}`).set("Authorization", asAdmin()).send({ venue: "Hall\u0000" })],
  ["booking with the token of a deleted user", async () => {
    const ghost = await createUser();
    await pool.query("DELETE FROM users WHERE id = $1", [ghost.user.id]);
    return request(app).post(`/api/events/${eventId}/book`).set("Authorization", `Bearer ${ghost.token}`).send({ tickets: 1 });
  }]
];

describe("bad input never produces a 500", () => {
  it.each(cases)("%s → 4xx", async (_label, run, allowSuccess) => {
    const result = await run();
    for (const res of Array.isArray(result) ? result : [result]) {
      if (allowSuccess && res.status < 300) continue;
      expect(res.status, JSON.stringify(res.body)).toBeGreaterThanOrEqual(400);
      expect(res.status, JSON.stringify(res.body)).toBeLessThan(500);
      expect(res.body.error?.code).toBeTypeOf("string");
    }
  });
});
