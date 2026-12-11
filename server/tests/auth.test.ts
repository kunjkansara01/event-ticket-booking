import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { ensureSchema, truncateAll, closePool } from "./helpers/db.js";

const app = buildApp();

const validUser = {
  name: "Asha Patel",
  email: "asha@example.com",
  password: "sup3r-secret"
};

beforeAll(ensureSchema);
beforeEach(truncateAll);
afterAll(closePool);

describe("POST /api/auth/register", () => {
  it("registers a new user and returns a token plus the user without the password", async () => {
    const res = await request(app).post("/api/auth/register").send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user).toMatchObject({
      name: validUser.name,
      email: validUser.email,
      role: "user"
    });
    expect(res.body.user.id).toBeTypeOf("string");
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it.each([
    ["missing name", { ...validUser, name: "" }],
    ["invalid email", { ...validUser, email: "not-an-email" }],
    ["short password", { ...validUser, password: "short" }]
  ])("rejects %s with 400", async (_label, payload) => {
    const res = await request(app).post("/api/auth/register").send(payload);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a duplicate email with 409", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, name: "Someone Else" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(validUser);
  });

  it("logs in with correct credentials and returns a token", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user.email).toBe(validUser.email);
  });

  it("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rejects an unknown email with 401 (no user enumeration)", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ghost@example.com", password: "whatever-123" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("spends the same bcrypt work on an unknown email as on a wrong password (no timing oracle)", async () => {
    const compare = vi.spyOn(bcrypt, "compare");
    try {
      await request(app).post("/api/auth/login").send({ email: validUser.email, password: "wrong-password" });
      const forKnownEmail = compare.mock.calls.length;
      compare.mockClear();

      await request(app).post("/api/auth/login").send({ email: "ghost@example.com", password: "wrong-password" });
      expect(forKnownEmail).toBe(1);
      expect(compare).toHaveBeenCalledTimes(1);
      // ...against a real cost-10 hash, so the work matches a stored password's.
      expect(String(compare.mock.calls[0]![1])).toMatch(/^\$2[aby]\$10\$/);
    } finally {
      compare.mockRestore();
    }
  });
});

describe("GET /api/auth/me (protected)", () => {
  it("returns the current user for a valid token", async () => {
    const register = await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${register.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
  });

  it("rejects a missing token with 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("rejects a garbage token with 401", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not.a.real.token");
    expect(res.status).toBe(401);
  });
});
