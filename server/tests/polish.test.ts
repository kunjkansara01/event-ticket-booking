import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { config } from "../src/config.js";
import { pool, withTransaction } from "../src/db/pool.js";
import { closePool, ensureSchema, truncateAll } from "./helpers/db.js";
import { createUser } from "./helpers/auth.js";

/** Finding 29: the small things a reviewer pokes at. */
const app = buildApp({ authRateLimit: { windowMs: 60_000, limit: 1000 } });

beforeAll(ensureSchema);
beforeEach(truncateAll);
afterAll(closePool);

describe("JWT algorithm is pinned", () => {
  it("rejects a token signed with the right secret but another algorithm (HS512)", async () => {
    const { user } = await createUser();
    const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { algorithm: "HS512" });
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it("issues HS256 tokens", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Algo", email: "algo@example.com", password: "password-123" });
    expect(jwt.decode(res.body.token, { complete: true })?.header.alg).toBe("HS256");
  });
});

describe("passwords and bcrypt's 72-byte limit", () => {
  const register = (password: string) =>
    request(app).post("/api/auth/register").send({ name: "Long", email: `l${password.length}@example.com`, password });

  it("refuses a password over 72 bytes (bcrypt would silently ignore the rest)", async () => {
    const res = await register("é".repeat(37)); // 37 characters, 74 bytes
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("password");
  });

  it("accepts exactly 72 bytes", async () => {
    expect((await register("é".repeat(36))).status).toBe(201);
  });
});

describe("withTransaction", () => {
  it("reports the original error even when ROLLBACK also fails", async () => {
    const original = new Error("the real problem");
    const release = vi.fn();
    const fakeClient = {
      query: vi.fn(async (sql: string) => {
        if (sql === "ROLLBACK") throw new Error("connection lost during rollback");
        return { rows: [], rowCount: 0 };
      }),
      release
    };
    const connect = vi.spyOn(pool, "connect").mockResolvedValueOnce(fakeClient as never);
    try {
      await expect(
        withTransaction(async () => {
          throw original;
        })
      ).rejects.toBe(original);
      // A client whose rollback failed may be broken: it is destroyed, not reused.
      expect(release).toHaveBeenCalledWith(true);
    } finally {
      connect.mockRestore();
    }
  });
});

describe("schema", () => {
  it("indexes bookings by event (delete checks and joins filter on it)", async () => {
    const { rows } = await pool.query(
      "SELECT indexdef FROM pg_indexes WHERE tablename = 'bookings' AND indexdef LIKE '%(event_id)%'"
    );
    expect(rows).toHaveLength(1);
  });
});
