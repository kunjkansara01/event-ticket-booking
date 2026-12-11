import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireAdmin, type AuthenticatedRequest } from "../auth/middleware.js";
import { eventsService } from "../events/events.service.js";
import { INT4_MAX, validateIdParam } from "../validation.js";
import { bookingsService } from "./bookings.service.js";

const bookSchema = z.object({
  tickets: z
    .number({ invalid_type_error: "Ticket count must be a number" })
    .int("Ticket count must be a whole number")
    .min(1, "You must book at least one ticket")
    .max(INT4_MAX, "Too many tickets")
});

const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: "Seat count must be a number" })
    .int("Seat count must be a whole number")
    .min(1, "You must add at least one seat")
    .max(INT4_MAX, "Too many seats")
});

/** Routes mounted under /api/events (booking + seat management). */
export const eventBookingRouter = Router();
eventBookingRouter.use(requireAuth);
eventBookingRouter.param("id", validateIdParam);

eventBookingRouter.post("/:id/book", async (req: AuthenticatedRequest, res, next) => {
  try {
    const { tickets } = bookSchema.parse(req.body);
    const booking = await bookingsService.book(req.auth!.userId, req.params.id!, tickets);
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
      res.json({ event: await eventsService.addSeats(req.params.id!, seats) });
    } catch (err) {
      next(err);
    }
  }
);

/** Routes mounted under /api/bookings. */
export const bookingsRouter = Router();
bookingsRouter.use(requireAuth);
bookingsRouter.param("id", validateIdParam);

bookingsRouter.get("/me", async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json({ bookings: await bookingsService.listMine(req.auth!.userId) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post("/:id/cancel", async (req: AuthenticatedRequest, res, next) => {
  try {
    const booking = await bookingsService.cancel(req.auth!.userId, req.params.id!);
    res.json({ booking });
  } catch (err) {
    next(err);
  }
});
