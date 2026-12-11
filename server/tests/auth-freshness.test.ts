import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { usersRepo } from "../src/auth/users.repo.js";
import { closePool, ensureSchema, truncateAll } from "./helpers/db.js";
import { createAdmin, createUser } from "./helpers/auth.js";
import { eventPayload } from "./helpers/events.js";

/**
 * Finding 20: a token is proof of who you are, not of what you may do. The role (and whether
 * the account still exists) must come from the database on every request, so demoting or
 * deleting a user takes effect at once instead of when their 24h token expires.
 */
const app = buildApp();

beforeAll(ensureSchema);
beforeEach(truncateAll);
afterAll(closePool);

const setRole = (id: string, role: "user" | "admin") =>
  pool.query("UPDATE users SET role = $2 WHERE id = $1", [id, role]);

describe("requireAuth reads the user from the database", () => {
  it("a demoted admin loses admin rights immediately (403)", async () => {
    const admin = await createAdmin();
    await setRole(admin.user.id, "user");

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send(eventPayload());
    expect(res.status).toBe(403);
  });

  it("a promoted user gains admin rights without a new token", async () => {
    const user = await createUser();
    await setRole(user.user.id, "admin");

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${user.token}`)
      .send(eventPayload());
    expect(res.status).toBe(201);
  });

  it("loads the user once per request, whichever router answers", async () => {
    const admin = await createAdmin();
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send(eventPayload());
    const id = created.body.event.id;
    const lookup = vi.spyOn(usersRepo, "findById");
    try {
      for (const [method, path, body] of [
        ["get", "/api/events", undefined],
        ["get", "/api/events/search?name=x", undefined],
        ["post", `/api/events/${id}/add-seats`, { seats: 1 }],
        ["post", `/api/events/${id}/book`, { tickets: 1 }],
        ["get", "/api/bookings/me", undefined]
      ] as const) {
        lookup.mockClear();
        const req = request(app)[method](path).set("Authorization", `Bearer ${admin.token}`);
        const res = await (body ? req.send(body) : req);
        expect(res.status, path).toBeLessThan(300);
        expect(lookup, `${method} ${path}`).toHaveBeenCalledTimes(1);
      }
    } finally {
      lookup.mockRestore();
    }
  });

  it("a deleted user's token is rejected with 401 everywhere", async () => {
    const ghost = await createUser();
    await pool.query("DELETE FROM users WHERE id = $1", [ghost.user.id]);
    const auth = { Authorization: `Bearer ${ghost.token}` };

    for (const res of [
      await request(app).get("/api/auth/me").set(auth),
      await request(app).get("/api/events").set(auth),
      await request(app).get("/api/bookings/me").set(auth)
    ]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("INVALID_TOKEN");
    }
  });
});
