/**
 * Seeds a demo admin, a demo user and a handful of upcoming events.
 * Idempotent: safe to run more than once.
 *
 *   Admin: admin@example.com / Admin@12345
 *   User:  demo@example.com  / Demo@12345
 */
import bcrypt from "bcryptjs";
import { pool } from "./pool.js";
import { migrate } from "./migrate.js";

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

async function upsertUser(name: string, email: string, password: string, role: string) {
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING`,
    [name, email, await bcrypt.hash(password, 10), role]
  );
}

async function main(): Promise<void> {
  await migrate();
  await upsertUser("Admin", "admin@example.com", "Admin@12345", "admin");
  await upsertUser("Demo User", "demo@example.com", "Demo@12345", "user");

  for (const [code, name, venue, category, startsAt, price, seats] of EVENTS) {
    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, starts_at, price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (event_code) DO NOTHING`,
      [code, name, venue, category, startsAt, price, seats]
    );
  }
  console.log("Seeded demo users and events.");
  console.log("  Admin: admin@example.com / Admin@12345");
  console.log("  User:  demo@example.com  / Demo@12345");
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
