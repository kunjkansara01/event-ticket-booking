import { withTransaction } from "../db/pool.js";
import { AppError, ForbiddenError, NotFoundError } from "../errors.js";
import { eventsRepo } from "../events/events.repo.js";
import {
  bookingsRepo,
  toBookingDto,
  type BookingDto,
  type BookingWithEventRow
} from "./bookings.repo.js";

const eventStarted = () =>
  new AppError(400, "EVENT_STARTED", "This event has already started");

export interface MyBooking extends BookingDto {
  event: {
    id: string;
    name: string;
    venue: string;
    category: string;
    startsAt: string;
  };
}

export const bookingsService = {
  /**
   * Book tickets inside one transaction:
   *   1. load the event (price, start time),
   *   2. atomically decrement seats only if enough remain,
   *   3. write the booking with the price captured at booking time.
   * If any step fails the whole transaction rolls back — seats are never
   * lost and bookings are never recorded without their seats.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
    return withTransaction(async (client) => {
      const event = await eventsRepo.findById(eventId, client);
      if (!event) throw new NotFoundError("Event not found");
      if (event.starts_at.getTime() <= Date.now()) throw eventStarted();

      const claimed = await bookingsRepo.claimSeats(client, eventId, tickets);
      if (!claimed) {
        throw new AppError(
          400,
          "INSUFFICIENT_SEATS",
          `Only ${event.seats_available} seat(s) available`
        );
      }

      const totalPrice = Number(event.price) * tickets;
      const row = await bookingsRepo.insert(client, userId, eventId, tickets, totalPrice);
      return toBookingDto(row);
    });
  },

  /**
   * Cancel a booking inside one transaction, locking the booking row
   * (SELECT ... FOR UPDATE) so two concurrent cancels can't both restore seats.
   */
  async cancel(userId: string, bookingId: string): Promise<BookingDto> {
    return withTransaction(async (client) => {
      const booking = await bookingsRepo.findByIdForUpdate(client, bookingId);
      if (!booking) throw new NotFoundError("Booking not found");
      if (booking.user_id !== userId) {
        throw new ForbiddenError("You can only cancel your own bookings");
      }
      if (booking.status === "cancelled") {
        throw new AppError(400, "ALREADY_CANCELLED", "This booking is already cancelled");
      }

      const event = await eventsRepo.findById(booking.event_id, client);
      if (event && event.starts_at.getTime() <= Date.now()) throw eventStarted();

      await bookingsRepo.releaseSeats(client, booking.event_id, booking.tickets);
      const cancelled = await bookingsRepo.markCancelled(client, bookingId);
      return toBookingDto(cancelled);
    });
  },

  async listMine(userId: string): Promise<MyBooking[]> {
    const rows = await bookingsRepo.listByUser(userId);
    return rows.map((row: BookingWithEventRow) => ({
      ...toBookingDto(row),
      event: {
        id: row.event_id,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        startsAt: row.event_starts_at.toISOString()
      }
    }));
  }
};
