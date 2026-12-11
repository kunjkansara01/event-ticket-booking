import type pg from "pg";
import { pool } from "../db/pool.js";
import type { Category } from "../events/events.repo.js";

export interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  booked_at: Date;
  cancelled_at: Date | null;
}

export interface BookingWithEventRow extends BookingRow {
  event_name: string;
  event_venue: string;
  event_category: Category;
  event_starts_at: Date;
}

export interface BookingDto {
  id: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: "confirmed" | "cancelled";
  bookedAt: string;
  cancelledAt: string | null;
}

export function toBookingDto(row: BookingRow): BookingDto {
  return {
    id: row.id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: Number(row.total_price),
    status: row.status,
    bookedAt: row.booked_at.toISOString(),
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null
  };
}

const COLUMNS =
  "id, user_id, event_id, tickets, total_price, status, booked_at, cancelled_at";

export const bookingsRepo = {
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

  /**
   * Record a booking at the event's current price. The total is computed in SQL, in NUMERIC,
   * so money never passes through a float. Call after claimSeats: its UPDATE locks the event
   * row, so the price cannot change between the claim and this insert.
   */
  async insert(
    client: pg.PoolClient,
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingRow> {
    const { rows } = await client.query<BookingRow>(
      `INSERT INTO bookings (user_id, event_id, tickets, total_price)
       SELECT $1, id, $3::integer, price * $3::integer FROM events WHERE id = $2
       RETURNING ${COLUMNS}`,
      [userId, eventId, tickets]
    );
    return rows[0]!;
  },

  /** Lock the booking row for the duration of a cancellation transaction. */
  async findByIdForUpdate(
    client: pg.PoolClient,
    id: string
  ): Promise<BookingRow | null> {
    const { rows } = await client.query<BookingRow>(
      `SELECT ${COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
      [id]
    );
    return rows[0] ?? null;
  },

  async markCancelled(client: pg.PoolClient, id: string): Promise<BookingRow> {
    const { rows } = await client.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = now()
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [id]
    );
    return rows[0]!;
  },

  async listByUser(userId: string): Promise<BookingWithEventRow[]> {
    const { rows } = await pool.query<BookingWithEventRow>(
      `SELECT b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.status,
              b.booked_at, b.cancelled_at,
              e.name AS event_name, e.venue AS event_venue,
              e.category AS event_category, e.starts_at AS event_starts_at
         FROM bookings b
         JOIN events e ON e.id = b.event_id
        WHERE b.user_id = $1
        ORDER BY b.booked_at DESC`,
      [userId]
    );
    return rows;
  },

  /** Only confirmed bookings block deleting an event; cancelled ones are history. */
  async hasConfirmedForEvent(client: pg.PoolClient, eventId: string): Promise<boolean> {
    const { rowCount } = await client.query(
      "SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1",
      [eventId]
    );
    return (rowCount ?? 0) > 0;
  },

  async deleteCancelledForEvent(client: pg.PoolClient, eventId: string): Promise<void> {
    await client.query("DELETE FROM bookings WHERE event_id = $1 AND status = 'cancelled'", [
      eventId
    ]);
  }
};
