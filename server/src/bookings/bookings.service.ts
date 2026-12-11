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
   *   1. atomically claim the seats, only if the event has not started and enough remain,
   *   2. write the booking with the price captured at booking time (total computed in SQL).
   * Postgres answers "has it started?" with its own clock, the same one the listings use.
   * If the claim fails, a second read says why. Any failure rolls the whole transaction back:
   * seats are never lost and bookings are never recorded without their seats.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
    return withTransaction(async (client) => {
      if (!(await bookingsRepo.claimSeats(client, eventId, tickets))) {
        const state = await eventsRepo.seatState(client, eventId);
        if (!state) throw new NotFoundError("Event not found");
        if (state.started) throw eventStarted();
        throw new AppError(
          400,
          "INSUFFICIENT_SEATS",
          `Only ${state.seatsAvailable} seat(s) available`
        );
      }
      return toBookingDto(await bookingsRepo.insert(client, userId, eventId, tickets));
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

      const state = await eventsRepo.seatState(client, booking.event_id);
      if (state?.started) throw eventStarted();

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
