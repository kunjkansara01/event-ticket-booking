import { Router } from "express";
import { z } from "zod";
import type { AuthenticatedRequest } from "../auth/middleware.js";
import { INT4_MAX, validateIdParam } from "../validation.js";
import { bookingsService } from "./bookings.service.js";

const bookSchema = z.object({
  tickets: z
    .number({ invalid_type_error: "Ticket count must be a number" })
    .int("Ticket count must be a whole number")
    .min(1, "You must book at least one ticket")
    .max(INT4_MAX, "Too many tickets")
});

/** Booking an event: mounted under /api/events, behind requireAuth (see app.ts). */
export const eventBookingRouter = Router();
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

/** Routes mounted under /api/bookings, behind requireAuth (see app.ts). */
export const bookingsRouter = Router();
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
