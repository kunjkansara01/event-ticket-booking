import { describe, expect, it } from "vitest";
import { EXAMPLE_JWT_SECRET, loadConfig } from "../src/config.js";

/** Finding 9: never run outside dev/test with a missing, published or weak JWT secret. */
const STRONG = "f3a9c1e07b5d4a2e9c8b7a6f5e4d3c2b1a0f9e8d";

describe("loadConfig: JWT secret", () => {
  it.each([
    ["missing", undefined],
    ["the .env.example value", EXAMPLE_JWT_SECRET],
    ["the built-in dev fallback", "dev-secret-do-not-use-in-prod"],
    ["shorter than 32 characters", "too-short-secret"]
  ])("refuses to start in production when the secret is %s", (_label, secret) => {
    expect(() => loadConfig({ NODE_ENV: "production", JWT_SECRET: secret })).toThrow(/JWT_SECRET/);
  });

  it("applies the same rule to any environment other than development or test", () => {
    expect(() => loadConfig({ NODE_ENV: "staging", JWT_SECRET: EXAMPLE_JWT_SECRET })).toThrow(
      /JWT_SECRET/
    );
  });

  it("accepts a strong secret in production", () => {
    expect(loadConfig({ NODE_ENV: "production", JWT_SECRET: STRONG }).jwtSecret).toBe(STRONG);
  });

  it.each([
    ["development", { NODE_ENV: "development" }],
    ["test", { NODE_ENV: "test", JWT_SECRET: EXAMPLE_JWT_SECRET }],
    ["an unset NODE_ENV (treated as development)", {}]
  ])("allows the convenience defaults in %s", (_label, env) => {
    expect(loadConfig(env).jwtSecret).toBeTypeOf("string");
  });
});
