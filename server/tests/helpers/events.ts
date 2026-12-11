/** Valid event payload factory; override any field per test. */
let codeCounter = 0;

export function eventPayload(overrides: Record<string, unknown> = {}) {
  codeCounter += 1;
  return {
    eventCode: `EVT-${codeCounter}-${Date.now()}`,
    name: "Midnight Synthwave Live",
    venue: "Aurora Arena, Mumbai",
    category: "concert",
    startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    price: 1499.5,
    seatsAvailable: 100,
    ...overrides
  };
}

export function pastEventPayload(overrides: Record<string, unknown> = {}) {
  return eventPayload({
    startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    ...overrides
  });
}

/** Insert an event straight into the database (the API refuses past start times). */
export async function insertEvent(overrides: Record<string, unknown> = {}): Promise<string> {
  const { pool } = await import("../../src/db/pool.js");
  const e = eventPayload(overrides);
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, starts_at, price, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [e.eventCode, e.name, e.venue, e.category, e.startsAt, e.price, e.seatsAvailable]
  );
  return rows[0].id as string;
}
