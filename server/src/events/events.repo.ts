import type pg from "pg";
import { pool } from "../db/pool.js";

export const CATEGORIES = ["concert", "conference", "sports", "theatre"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: Category;
  starts_at: Date;
  price: string; // NUMERIC comes back as string from pg
  seats_available: number;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export function toEventDto(row: EventRow): EventDto {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at.toISOString(),
    price: Number(row.price),
    seatsAvailable: row.seats_available
  };
}

export interface NewEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
}

export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: Category;
  dateFrom?: Date;
  dateTo?: Date;
  priceMin?: number;
  priceMax?: number;
  /** Most rows to return. */
  limit: number;
}

/** Make user text match literally inside LIKE: escape the escape char and both wildcards. */
const likeLiteral = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

const COLUMNS =
  "id, event_code, name, venue, category, starts_at, price, seats_available";

export const eventsRepo = {
  async create(e: NewEvent): Promise<EventRow> {
    const { rows } = await pool.query<EventRow>(
      `INSERT INTO events (event_code, name, venue, category, starts_at, price, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUMNS}`,
      [e.eventCode, e.name, e.venue, e.category, e.startsAt, e.price, e.seatsAvailable]
    );
    return rows[0]!;
  },

  async findById(id: string, client?: pg.PoolClient): Promise<EventRow | null> {
    const { rows } = await (client ?? pool).query<EventRow>(
      `SELECT ${COLUMNS} FROM events WHERE id = $1`,
      [id]
    );
    return rows[0] ?? null;
  },

  /** Whether the event has started, by the database's clock (null: no such event). */
  async seatState(
    client: pg.PoolClient,
    id: string
  ): Promise<{ started: boolean; seatsAvailable: number } | null> {
    const { rows } = await client.query<{ started: boolean; seats_available: number }>(
      "SELECT starts_at <= now() AS started, seats_available FROM events WHERE id = $1",
      [id]
    );
    const row = rows[0];
    return row ? { started: row.started, seatsAvailable: row.seats_available } : null;
  },

  async findByCode(eventCode: string): Promise<EventRow | null> {
    const { rows } = await pool.query<EventRow>(
      `SELECT ${COLUMNS} FROM events WHERE event_code = $1`,
      [eventCode]
    );
    return rows[0] ?? null;
  },

  async listUpcoming(): Promise<EventRow[]> {
    const { rows } = await pool.query<EventRow>(
      `SELECT ${COLUMNS} FROM events WHERE starts_at > now() ORDER BY starts_at ASC`
    );
    return rows;
  },

  async listAll(): Promise<EventRow[]> {
    const { rows } = await pool.query<EventRow>(
      `SELECT ${COLUMNS} FROM events
        ORDER BY starts_at <= now(),
                 CASE WHEN starts_at > now() THEN starts_at END ASC,
                 starts_at DESC`
    );
    return rows;
  },

  /** Dynamic, fully parameterized WHERE clause — searches upcoming events. */
  async search(f: SearchFilters): Promise<EventRow[]> {
    const where: string[] = ["starts_at > now()"];
    const params: unknown[] = [];
    const add = (clause: string, value: unknown) => {
      params.push(value);
      where.push(clause.replace("?", `$${params.length}`));
    };

    if (f.name) add("name ILIKE ? ESCAPE '\\'", likeLiteral(f.name));
    if (f.venue) add("venue ILIKE ? ESCAPE '\\'", likeLiteral(f.venue));
    if (f.category) add("category = ?", f.category);
    if (f.dateFrom) add("starts_at >= ?", f.dateFrom);
    if (f.dateTo) add("starts_at <= ?", f.dateTo);
    if (f.priceMin !== undefined) add("price >= ?", f.priceMin);
    if (f.priceMax !== undefined) add("price <= ?", f.priceMax);

    params.push(f.limit);
    const { rows } = await pool.query<EventRow>(
      `SELECT ${COLUMNS} FROM events WHERE ${where.join(" AND ")}
        ORDER BY starts_at ASC LIMIT $${params.length}`,
      params
    );
    return rows;
  },

  async update(id: string, patch: Partial<NewEvent>): Promise<EventRow | null> {
    const mapping: Record<string, string> = {
      eventCode: "event_code",
      name: "name",
      venue: "venue",
      category: "category",
      startsAt: "starts_at",
      price: "price",
      seatsAvailable: "seats_available"
    };
    const sets: string[] = [];
    const params: unknown[] = [];
    for (const [key, column] of Object.entries(mapping)) {
      const value = (patch as Record<string, unknown>)[key];
      if (value !== undefined) {
        params.push(value);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    const { rows } = await pool.query<EventRow>(
      `UPDATE events SET ${sets.join(", ")} WHERE id = $${params.length}
       RETURNING ${COLUMNS}`,
      params
    );
    return rows[0] ?? null;
  },

  /**
   * Atomically claim seats: decrements only while the event has not started (by the
   * database's clock) and enough seats remain. Returns false otherwise. This single
   * conditional UPDATE is what makes overselling impossible, even under concurrent requests.
   */
  async claimSeats(
    client: pg.PoolClient,
    eventId: string,
    tickets: number
  ): Promise<boolean> {
    const { rowCount } = await client.query(
      `UPDATE events
         SET seats_available = seats_available - $2
       WHERE id = $1 AND starts_at > now() AND seats_available >= $2`,
      [eventId, tickets]
    );
    return (rowCount ?? 0) > 0;
  },

  /** Give seats back (a cancellation). */
  async releaseSeats(
    client: pg.PoolClient,
    eventId: string,
    tickets: number
  ): Promise<void> {
    await client.query(
      "UPDATE events SET seats_available = seats_available + $2 WHERE id = $1",
      [eventId, tickets]
    );
  },

  /** Increment seats (admin); returns the updated row or null when the event is unknown. */
  async addSeats(id: string, seats: number): Promise<EventRow | null> {
    const { rows } = await pool.query<EventRow>(
      `UPDATE events SET seats_available = seats_available + $2
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [id, seats]
    );
    return rows[0] ?? null;
  },

  /** Lock the event row so no booking can claim seats while it is being deleted. */
  async lockForUpdate(client: pg.PoolClient, id: string): Promise<boolean> {
    const { rowCount } = await client.query("SELECT 1 FROM events WHERE id = $1 FOR UPDATE", [id]);
    return (rowCount ?? 0) > 0;
  },

  async delete(client: pg.PoolClient, id: string): Promise<void> {
    await client.query("DELETE FROM events WHERE id = $1", [id]);
  }
};
