import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import { ensureSchema, closePool } from "./helpers/db.js";

/** Finding 11: security headers, a CORS allowlist and rate limiting on /api/auth. */
beforeAll(ensureSchema);
afterAll(closePool);

const preflight = (app: ReturnType<typeof buildApp>, origin: string) =>
  request(app)
    .options("/api/events")
    .set("Origin", origin)
    .set("Access-Control-Request-Method", "POST");

describe("security headers", () => {
  it("sets helmet's headers and hides the framework", async () => {
    const res = await request(buildApp()).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("CORS allowlist", () => {
  it("allows the default dev origin", async () => {
    const res = await preflight(buildApp(), "http://localhost:5173");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  it("does not allow an unknown origin", async () => {
    const res = await preflight(buildApp(), "https://evil.example");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("uses the configured list instead of the default", async () => {
    const app = buildApp({ corsOrigins: ["https://tickets.example"] });
    expect((await preflight(app, "https://tickets.example")).headers["access-control-allow-origin"]).toBe(
      "https://tickets.example"
    );
    expect((await preflight(app, "http://localhost:5173")).headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("rate limiting on /api/auth", () => {
  it("answers 429 once failed attempts exceed the limit", async () => {
    const app = buildApp({ authRateLimit: { windowMs: 60_000, limit: 3 } });
    const attempt = () =>
      request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: "guess-123" });

    for (let i = 0; i < 3; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
  });
});
