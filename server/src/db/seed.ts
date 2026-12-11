/**
 * Seeds an admin, a demo user and a handful of upcoming events. Idempotent: safe to run
 * more than once.
 *
 * Development/test: the documented demo accounts below.
 * Anywhere else (NODE_ENV set to something other than development/test): refuses to run
 * unless SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set, and seeds only that admin, so a
 * deployed instance never carries a publicly documented password.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { modeOf } from "../config.js";
import { pool } from "./pool.js";
import { migrate } from "./migrate.js";

type Role = "user" | "admin";
export interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export const DEMO_USERS: SeedUser[] = [
  { name: "Admin", email: "admin@example.com", password: "Admin@12345", role: "admin" },
  { name: "Demo User", email: "demo@example.com", password: "Demo@12345", role: "user" }
];

const MIN_PROD_PASSWORD = 12;

/** Who to seed for this environment; throws when seeding would be unsafe. */
export function seedUsers(env: Record<string, string | undefined> = process.env): SeedUser[] {
  if (modeOf(env) !== "production-like") return DEMO_USERS;

  const email = env.SEED_ADMIN_EMAIL?.trim();
  const password = env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      `Refusing to seed with NODE_ENV=${env.NODE_ENV}: set SEED_ADMIN_EMAIL and ` +
        "SEED_ADMIN_PASSWORD (the demo accounts are for development only)."
    );
  }
  if (DEMO_USERS.some((u) => u.password === password) || password.length < MIN_PROD_PASSWORD) {
    throw new Error(
      `SEED_ADMIN_PASSWORD must be at least ${MIN_PROD_PASSWORD} characters and not a ` +
        "documented demo password."
    );
  }
  return [{ name: "Admin", email, password, role: "admin" }];
}

const inDays = (d: number, hour = 19) => {
  const date = new Date();
  date.setDate(date.getDate() + d);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const EVENTS = [
  ["NEON-NIGHTS", "Neon Nights: Synthwave Live", "Aurora Arena, Mumbai", "concert", inDays(7), 1499, 250],
  ["DEVCON-26", "DevCon India 2026", "HITEX Convention Centre, Hyderabad", "conference", inDays(14, 9), 2999, 500],
  ["CUP-FINAL", "Premier Cup Final", "Salt Lake Stadium, Kolkata", "sports", inDays(21, 17), 1200, 1200],
  ["HAMLET-X", "Hamlet: Reimagined", "Prithvi Theatre, Mumbai", "theatre", inDays(10), 850, 120],
  ["AI-SUMMIT", "Applied AI Summit", "Bangalore International Centre", "conference", inDays(30, 10), 4500, 300],
  ["RAGA-ROOTS", "Raga & Roots: Classical Evening", "Siri Fort Auditorium, Delhi", "concert", inDays(12), 999, 400],
  ["DERBY-DAY", "City Derby", "DY Patil Stadium, Navi Mumbai", "sports", inDays(28, 19), 1800, 2000],
  ["MIDSUMMER", "A Midsummer Night's Dream", "Ranga Shankara, Bangalore", "theatre", inDays(18), 650, 3]
] as const;

async function upsertUser({ name, email, password, role }: SeedUser) {
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING`,
    [name, email, await bcrypt.hash(password, 10), role]
  );
}

async function main(): Promise<void> {
  const users = seedUsers();
  await migrate();
  for (const user of users) await upsertUser(user);

  for (const [code, name, venue, category, startsAt, price, seats] of EVENTS) {
    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, starts_at, price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (event_code) DO NOTHING`,
      [code, name, venue, category, startsAt, price, seats]
    );
  }
  console.log("Seeded users and events.");
  for (const user of users) {
    // Only the documented demo accounts are ever echoed with their password.
    const shown = users === DEMO_USERS ? ` / ${user.password}` : "";
    console.log(`  ${user.role === "admin" ? "Admin" : "User"}: ${user.email}${shown}`);
  }
}

const invokedDirectly =
  !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
