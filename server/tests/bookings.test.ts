import { beforeAll, beforeEach, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { ensureSchema, truncateAll, closePool } from "./helpers/db.js";
import { createAdmin, createUser } from "./helpers/auth.js";
import { eventPayload } from "./helpers/events.js";

const app = buildApp();

let admin: Awaited<ReturnType<typeof createAdmin>>;
let user: Awaited<ReturnType<typeof createUser>>;

beforeAll(ensureSchema);
beforeEach(async () => {
  await truncateAll();
  admin = await createAdmin();
  user = await createUser();
});
afterAll(closePool);

async function createEvent(overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${admin.token}`)
    .send(eventPayload(overrides));
  return res.body.event as { id: string; price: number; seatsAvailable: number };
}

const book = (eventId: string, tickets: unknown, token = user.token) =>
  request(app)
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });

async function seatsOf(eventId: string): Promise<number> {
  const { rows } = await pool.query(
    "SELECT seats_available FROM events WHERE id = $1",
    [eventId]
  );
  return rows[0].seats_available;
}

/** Force an event into the past, bypassing the API (for started-event rules). */
async function forceEventIntoPast(eventId: string): Promise<void> {
  await pool.query("UPDATE events SET starts_at = now() - interval '1 hour' WHERE id = $1", [
    eventId
  ]);
}

describe("POST /api/events/:id/book", () => {
  it("books tickets, decrements seats and records total price at booking time", async () => {
    const event = await createEvent({ price: 500, seatsAvailable: 10 });
    const res = await book(event.id, 3);

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      tickets: 3,
      totalPrice: 1500,
      status: "confirmed"
    });
    expect(res.body.booking.id).toBeTypeOf("string");
    expect(res.body.booking.bookedAt).toBeTypeOf("string");
    expect(await seatsOf(event.id)).toBe(7);
  });

  it("keeps the price captured at booking time after the event's price changes", async () => {
    const event = await createEvent({ price: 500, seatsAvailable: 10 });
    expect((await book(event.id, 3)).body.booking.totalPrice).toBe(1500);

    const reprice = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ price: 900 });
    expect(reprice.status).toBe(200);

    const mine = await request(app).get("/api/bookings/me").set("Authorization", `Bearer ${user.token}`);
    expect(mine.body.bookings).toHaveLength(1);
    expect(mine.body.bookings[0].totalPrice).toBe(1500);
    // …while a new booking pays the new price.
    expect((await book(event.id, 1)).body.booking.totalPrice).toBe(900);
  });

  it.each([
    ["zero", 0],
    ["negative", -2],
    ["fractional", 1.5],
    ["non-numeric", "two"]
  ])("rejects %s ticket count with 400 and leaves seats unchanged", async (_l, tickets) => {
    const event = await createEvent({ seatsAvailable: 10 });
    const res = await book(event.id, tickets);

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("rejects booking more tickets than seats available, seats unchanged", async () => {
    const event = await createEvent({ seatsAvailable: 5 });
    const res = await book(event.id, 6);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INSUFFICIENT_SEATS");
    expect(await seatsOf(event.id)).toBe(5);
  });

  it("allows booking exactly the remaining seats, then rejects the next booking", async () => {
    const event = await createEvent({ seatsAvailable: 4 });
    expect((await book(event.id, 4)).status).toBe(201);
    const soldOut = await book(event.id, 1);

    expect(soldOut.status).toBe(400);
    expect(soldOut.body.error.code).toBe("INSUFFICIENT_SEATS");
    expect(await seatsOf(event.id)).toBe(0);
  });

  it("rejects booking an event that has already started", async () => {
    const event = await createEvent();
    await forceEventIntoPast(event.id);
    const res = await book(event.id, 1);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EVENT_STARTED");
  });

  it("404s for an unknown event", async () => {
    const res = await book("00000000-0000-0000-0000-000000000000", 1);
    expect(res.status).toBe(404);
  });

  it("requires authentication", async () => {
    const event = await createEvent();
    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });
    expect(res.status).toBe(401);
  });
});

describe("POST /api/events/:id/add-seats", () => {
  it("lets an admin add seats", async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(60);
  });

  it("rejects a non-admin with 403", async () => {
    const event = await createEvent();
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ seats: 10 });
    expect(res.status).toBe(403);
  });

  it.each([
    ["zero", 0],
    ["negative", -5],
    ["fractional", 2.5]
  ])("rejects %s seats with 400", async (_l, seats) => {
    const event = await createEvent({ seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ seats });
    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("404s for an unknown event", async () => {
    const res = await request(app)
      .post("/api/events/00000000-0000-0000-0000-000000000000/add-seats")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ seats: 10 });
    expect(res.status).toBe(404);
  });
});

describe("GET /api/bookings/me", () => {
  it("lists only the logged-in user's bookings with event details, newest first", async () => {
    const eventA = await createEvent({ name: "Event A", price: 100 });
    const eventB = await createEvent({ name: "Event B", price: 200 });
    const otherUser = await createUser();

    await book(eventA.id, 1);
    await book(eventB.id, 2);
    await book(eventA.id, 3, otherUser.token);

    const res = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(2);
    expect(res.body.bookings[0].event.name).toBe("Event B");
    expect(res.body.bookings[0].totalPrice).toBe(400);
    expect(res.body.bookings[1].event.name).toBe("Event A");
  });

  it("requires authentication", async () => {
    const res = await request(app).get("/api/bookings/me");
    expect(res.status).toBe(401);
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  async function makeBooking(tickets = 2) {
    const event = await createEvent({ seatsAvailable: 10, price: 100 });
    const res = await book(event.id, tickets);
    return { event, bookingId: res.body.booking.id as string };
  }

  it("cancels a booking and returns its tickets to the pool", async () => {
    const { event, bookingId } = await makeBooking(2);
    expect(await seatsOf(event.id)).toBe(8);

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe("cancelled");
    expect(res.body.booking.cancelledAt).toBeTypeOf("string");
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("cannot be cancelled twice", async () => {
    const { event, bookingId } = await makeBooking(2);
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${user.token}`);
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("ALREADY_CANCELLED");
    expect(await seatsOf(event.id)).toBe(10); // seats restored once, not twice
  });

  it("only the user who made the booking can cancel it", async () => {
    const { bookingId } = await makeBooking();
    const stranger = await createUser();
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${stranger.token}`);

    expect(res.status).toBe(403);
  });

  it("cannot cancel after the event has started", async () => {
    const { event, bookingId } = await makeBooking();
    await forceEventIntoPast(event.id);
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EVENT_STARTED");
  });

  it("404s for an unknown booking", async () => {
    const res = await request(app)
      .post("/api/bookings/00000000-0000-0000-0000-000000000000/cancel")
      .set("Authorization", `Bearer ${user.token}`);
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/events/:id with bookings", () => {
  const deleteEvent = (id: string) =>
    request(app).delete(`/api/events/${id}`).set("Authorization", `Bearer ${admin.token}`);
  const cancel = (bookingId: string) =>
    request(app).post(`/api/bookings/${bookingId}/cancel`).set("Authorization", `Bearer ${user.token}`);

  it("refuses to delete an event that has confirmed bookings (409)", async () => {
    const event = await createEvent();
    await book(event.id, 1);

    const res = await deleteEvent(event.id);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EVENT_HAS_BOOKINGS");
  });

  it("deletes an event whose bookings are all cancelled, along with those bookings (finding 22)", async () => {
    const event = await createEvent();
    const first = await book(event.id, 2);
    const second = await book(event.id, 1);
    await cancel(first.body.booking.id);
    await cancel(second.body.booking.id);

    const res = await deleteEvent(event.id);
    expect(res.status).toBe(204);

    const { rows } = await pool.query("SELECT count(*)::int AS n FROM bookings WHERE event_id = $1", [event.id]);
    expect(rows[0].n).toBe(0);
    const mine = await request(app).get("/api/bookings/me").set("Authorization", `Bearer ${user.token}`);
    expect(mine.body.bookings).toHaveLength(0);
  });

  it("still refuses when only some bookings are cancelled", async () => {
    const event = await createEvent();
    const first = await book(event.id, 2);
    await book(event.id, 1);
    await cancel(first.body.booking.id);

    const res = await deleteEvent(event.id);
    expect(res.status).toBe(409);
    expect(await seatsOf(event.id)).toBe(99);
  });
});
