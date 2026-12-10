import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireAdmin, type AuthenticatedRequest } from "../auth/middleware.js";
import { NotFoundError } from "../errors.js";
import { eventsRepo, toEventDto } from "../events/events.repo.js";
import { pool } from "../db/pool.js";
import { bookingsService } from "./bookings.service.js";

const bookSchema = z.object({
  tickets: z
    .number({ invalid_type_error: "Ticket count must be a number" })
    .int("Ticket count must be a whole number")
    .min(1, "You must book at least one ticket")
});

const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: "Seat count must be a number" })
    .int("Seat count must be a whole number")
    .min(1, "You must add at least one seat")
});

/** Routes mounted under /api/events (booking + seat management). */
export const eventBookingRouter = Router();
eventBookingRouter.use(requireAuth);

eventBookingRouter.post("/:id/book", async (req: AuthenticatedRequest, res, next) => {
  try {
    const { tickets } = bookSchema.parse(req.body);
    const booking = await bookingsService.book(req.auth!.userId, req.params.id, tickets);
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
});

eventBookingRouter.post(
  "/:id/add-seats",
  requireAdmin,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { seats } = addSeatsSchema.parse(req.body);
      const { rows } = await pool.query(
        `UPDATE events SET seats_available = seats_available + $2
         WHERE id = $1
         RETURNING id`,
        [req.params.id, seats]
      );
      if (rows.length === 0) throw new NotFoundError("Event not found");
      const event = await eventsRepo.findById(req.params.id);
      res.json({ event: toEventDto(event!) });
    } catch (err) {
      next(err);
    }
  }
);

/** Routes mounted under /api/bookings. */
export const bookingsRouter = Router();
bookingsRouter.use(requireAuth);

bookingsRouter.get("/me", async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json({ bookings: await bookingsService.listMine(req.auth!.userId) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post("/:id/cancel", async (req: AuthenticatedRequest, res, next) => {
  try {
    const booking = await bookingsService.cancel(req.auth!.userId, req.params.id);
    res.json({ booking });
  } catch (err) {
    next(err);
  }
});
