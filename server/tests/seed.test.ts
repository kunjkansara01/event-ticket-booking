import { describe, expect, it } from "vitest";
import { DEMO_USERS, seedUsers } from "../src/db/seed.js";

/** Finding 10: the seed must not create the documented demo admin on a real deployment. */
const ADMIN_ENV = { SEED_ADMIN_EMAIL: "ops@tixora.example", SEED_ADMIN_PASSWORD: "a-long-unique-passphrase" };

describe("seedUsers", () => {
  it("seeds the documented demo admin and user in development", () => {
    expect(seedUsers({ NODE_ENV: "development" })).toEqual(DEMO_USERS);
  });

  it("refuses to seed in production without admin credentials from env", () => {
    expect(() => seedUsers({ NODE_ENV: "production" })).toThrow(/SEED_ADMIN_EMAIL/);
  });

  it("refuses the documented demo password in production", () => {
    const demoPassword = DEMO_USERS.find((u) => u.role === "admin")!.password;
    expect(() =>
      seedUsers({ NODE_ENV: "production", ...ADMIN_ENV, SEED_ADMIN_PASSWORD: demoPassword })
    ).toThrow(/SEED_ADMIN_PASSWORD/);
  });

  it("refuses a short admin password in production", () => {
    expect(() =>
      seedUsers({ NODE_ENV: "production", ...ADMIN_ENV, SEED_ADMIN_PASSWORD: "short" })
    ).toThrow(/SEED_ADMIN_PASSWORD/);
  });

  it("seeds only the env-provided admin in production (no demo user)", () => {
    expect(seedUsers({ NODE_ENV: "production", ...ADMIN_ENV })).toEqual([
      { name: "Admin", email: ADMIN_ENV.SEED_ADMIN_EMAIL, password: ADMIN_ENV.SEED_ADMIN_PASSWORD, role: "admin" }
    ]);
  });
});
