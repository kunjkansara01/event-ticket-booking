import { beforeAll, beforeEach, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { ensureSchema, truncateAll, closePool } from "./helpers/db.js";
import { createAdmin, createUser } from "./helpers/auth.js";
import { eventPayload, insertEvent, pastEventPayload } from "./helpers/events.js";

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

const asAdmin = () => `Bearer ${admin.token}`;
const asUser = () => `Bearer ${user.token}`;

async function createEvent(overrides: Record<string, unknown> = {}) {
  return request(app)
    .post("/api/events")
    .set("Authorization", asAdmin())
    .send(eventPayload(overrides));
}

describe("POST /api/events", () => {
  it("lets an admin create an event with all required fields", async () => {
    const payload = eventPayload({ eventCode: "ROCK-2026" });
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", asAdmin())
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: "ROCK-2026",
      name: payload.name,
      venue: payload.venue,
      category: "concert",
      price: 1499.5,
      seatsAvailable: 100
    });
    expect(res.body.event.id).toBeTypeOf("string");
    expect(new Date(res.body.event.startsAt).toISOString()).toBe(payload.startsAt);
  });

  it("rejects a non-admin user with 403", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", asUser())
      .send(eventPayload());
    expect(res.status).toBe(403);
  });

  it("rejects an unauthenticated request with 401", async () => {
    const res = await request(app).post("/api/events").send(eventPayload());
    expect(res.status).toBe(401);
  });

  it.each([
    ["unknown category", { category: "circus" }],
    ["negative price", { price: -5 }],
    ["negative seats", { seatsAvailable: -1 }],
    ["fractional seats", { seatsAvailable: 10.5 }],
    ["missing name", { name: "" }],
    ["invalid date", { startsAt: "not-a-date" }]
  ])("rejects %s with 400", async (_label, overrides) => {
    const res = await createEvent(overrides);
    expect(res.status).toBe(400);
  });

  it("rejects an event that starts in the past (400)", async () => {
    const res = await createEvent(pastEventPayload());
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a duplicate event code with 409 and a clear error", async () => {
    await createEvent({ eventCode: "DUP-01" });
    const res = await createEvent({ eventCode: "DUP-01" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EVENT_CODE_TAKEN");
    expect(res.body.error.message).toMatch(/code/i);
  });
});

describe("GET /api/events", () => {
  it("returns only upcoming events, soonest first", async () => {
    const soon = new Date(Date.now() + 1 * 24 * 3600 * 1000).toISOString();
    const later = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    await createEvent({ name: "Later Event", startsAt: later });
    await createEvent({ name: "Sooner Event", startsAt: soon });
    // The API refuses past start times, so the past event goes straight into the database.
    await insertEvent(pastEventPayload({ name: "Yesterday Event" }));

    const res = await request(app).get("/api/events").set("Authorization", asUser());

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual([
      "Sooner Event",
      "Later Event"
    ]);
  });

  it("requires authentication", async () => {
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(401);
  });

  describe("?includePast=true (admin console)", () => {
    beforeEach(async () => {
      await createEvent({ name: "Upcoming Event" });
      await insertEvent(pastEventPayload({ name: "Past Event" }));
    });

    it("lets an admin list past events too, upcoming first", async () => {
      const res = await request(app).get("/api/events?includePast=true").set("Authorization", asAdmin());
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { name: string }) => e.name)).toEqual(["Upcoming Event", "Past Event"]);
    });

    it("is admin-only (403 for a user)", async () => {
      const res = await request(app).get("/api/events?includePast=true").set("Authorization", asUser());
      expect(res.status).toBe(403);
    });

    it("rejects a value other than true/false (400)", async () => {
      const res = await request(app).get("/api/events?includePast=yes").set("Authorization", asAdmin());
      expect(res.status).toBe(400);
    });
  });
});

describe("GET /api/events/search", () => {
  beforeEach(async () => {
    await createEvent({
      name: "Jazz Under Stars",
      venue: "Blue Note, Delhi",
      category: "concert",
      price: 800,
      startsAt: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString()
    });
    await createEvent({
      name: "DevCon India",
      venue: "HITEX, Hyderabad",
      category: "conference",
      price: 2500,
      startsAt: new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString()
    });
    await createEvent({
      name: "Premier Cup Final",
      venue: "Salt Lake Stadium, Kolkata",
      category: "sports",
      price: 1200,
      startsAt: new Date(Date.now() + 40 * 24 * 3600 * 1000).toISOString()
    });
  });

  const search = (qs: string) =>
    request(app).get(`/api/events/search?${qs}`).set("Authorization", asUser());

  it("matches by partial, case-insensitive name", async () => {
    const res = await search("name=jazz");
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].name).toBe("Jazz Under Stars");
  });

  it("matches by venue", async () => {
    const res = await search("venue=hitex");
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual(["DevCon India"]);
  });

  it("filters by category", async () => {
    const res = await search("category=sports");
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual([
      "Premier Cup Final"
    ]);
  });

  it("filters by date range", async () => {
    const from = new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString();
    const to = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    const res = await search(`dateFrom=${from}&dateTo=${to}`);
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual(["DevCon India"]);
  });

  it("filters by price range", async () => {
    const res = await search("priceMin=1000&priceMax=2000");
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual([
      "Premier Cup Final"
    ]);
  });

  it("combines filters (AND semantics)", async () => {
    const res = await search("category=concert&priceMax=1000&name=jazz");
    expect(res.body.events).toHaveLength(1);
  });

  it("rejects an invalid category with 400", async () => {
    const res = await search("category=opera");
    expect(res.status).toBe(400);
  });
});

describe("GET /api/events/search: edge cases (finding 23)", () => {
  const search = (query: string) =>
    request(app).get(`/api/events/search?${query}`).set("Authorization", asUser());
  const names = (res: request.Response) => res.body.events.map((e: { name: string }) => e.name);

  it("treats % and _ in the text as literal characters, not wildcards", async () => {
    await createEvent({ name: "100% Rock" });
    await createEvent({ name: "1000 Voices" });
    await createEvent({ name: "A_B Sessions" });
    await createEvent({ name: "AxB Sessions" });

    expect(names(await search("name=100%25"))).toEqual(["100% Rock"]);
    expect(names(await search("name=A_B"))).toEqual(["A_B Sessions"]);
  });

  it("treats a backslash literally too", async () => {
    await createEvent({ name: "Back\\slash Night" });
    await createEvent({ name: "Backslash Night" });
    expect(names(await search("name=k%5Cs"))).toEqual(["Back\\slash Night"]);
  });

  it("rejects dateFrom after dateTo (400)", async () => {
    const res = await search("dateFrom=2030-02-01&dateTo=2030-01-01");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects priceMin above priceMax (400)", async () => {
    const res = await search("priceMin=500&priceMax=100");
    expect(res.status).toBe(400);
  });

  it("caps results with ?limit (1-100)", async () => {
    for (let i = 0; i < 3; i++) await createEvent();
    expect((await search("limit=2")).body.events).toHaveLength(2);
    expect((await search("")).body.events).toHaveLength(3);
    for (const bad of ["limit=0", "limit=101", "limit=2.5", "limit=abc"]) {
      expect((await search(bad)).status, bad).toBe(400);
    }
  });
});

describe("PUT /api/events/:id", () => {
  it("lets an admin update event details", async () => {
    const created = await createEvent({ name: "Old Name", price: 100 });
    const res = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", asAdmin())
      .send({ name: "New Name", price: 250 });

    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe("New Name");
    expect(res.body.event.price).toBe(250);
  });

  it("rejects a non-admin with 403", async () => {
    const created = await createEvent();
    const res = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", asUser())
      .send({ name: "Hacked" });
    expect(res.status).toBe(403);
  });

  it("404s for an unknown event", async () => {
    const res = await request(app)
      .put("/api/events/00000000-0000-0000-0000-000000000000")
      .set("Authorization", asAdmin())
      .send({ name: "Ghost" });
    expect(res.status).toBe(404);
  });

  it("rejects changing the code to one another event already uses (409)", async () => {
    await createEvent({ eventCode: "CODE-A" });
    const b = await createEvent({ eventCode: "CODE-B" });
    const res = await request(app)
      .put(`/api/events/${b.body.event.id}`)
      .set("Authorization", asAdmin())
      .send({ eventCode: "CODE-A" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EVENT_CODE_TAKEN");
  });

  it("refuses to overwrite seatsAvailable, which bookings own (400, seats unchanged)", async () => {
    const created = await createEvent({ seatsAvailable: 100 });
    const id = created.body.event.id;
    const res = await request(app)
      .put(`/api/events/${id}`)
      .set("Authorization", asAdmin())
      .send({ name: "Renamed", seatsAvailable: 5000 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");

    const list = await request(app).get("/api/events").set("Authorization", asUser());
    expect(list.body.events[0]).toMatchObject({ name: "Midnight Synthwave Live", seatsAvailable: 100 });
  });

  it("rejects fields it does not know (no mass assignment)", async () => {
    const created = await createEvent();
    const res = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", asAdmin())
      .send({ name: "Renamed", id: "00000000-0000-0000-0000-000000000000" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/events/:id", () => {
  it("lets an admin delete an event", async () => {
    const created = await createEvent();
    const res = await request(app)
      .delete(`/api/events/${created.body.event.id}`)
      .set("Authorization", asAdmin());
    expect(res.status).toBe(204);

    const list = await request(app).get("/api/events").set("Authorization", asUser());
    expect(list.body.events).toHaveLength(0);
  });

  it("rejects a non-admin with 403", async () => {
    const created = await createEvent();
    const res = await request(app)
      .delete(`/api/events/${created.body.event.id}`)
      .set("Authorization", asUser());
    expect(res.status).toBe(403);
  });

  it("404s for an unknown event", async () => {
    const res = await request(app)
      .delete("/api/events/00000000-0000-0000-0000-000000000000")
      .set("Authorization", asAdmin());
    expect(res.status).toBe(404);
  });
});
