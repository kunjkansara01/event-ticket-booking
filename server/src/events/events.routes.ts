import { Router } from "express";
import { z } from "zod";
import { requireAdmin, type AuthenticatedRequest } from "../auth/middleware.js";
import { ForbiddenError } from "../errors.js";
import { INT4_MAX, PRICE_MAX, validateIdParam } from "../validation.js";
import { CATEGORIES } from "./events.repo.js";
import { eventsService } from "./events.service.js";

const isoDate = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), "Invalid date")
  .transform((s) => new Date(s));

const baseEventSchema = z.object({
  eventCode: z.string().trim().min(1, "Event code is required").max(50),
  name: z.string().trim().min(1, "Name is required").max(200),
  venue: z.string().trim().min(1, "Venue is required").max(200),
  category: z.enum(CATEGORIES),
  startsAt: isoDate,
  price: z
    .number()
    .nonnegative("Price cannot be negative")
    .max(PRICE_MAX, `Price cannot exceed ${PRICE_MAX}`)
    .multipleOf(0.01, "Price can have at most two decimal places"),
  seatsAvailable: z
    .number()
    .int("Seats must be a whole number")
    .nonnegative()
    .max(INT4_MAX, "Too many seats")
});

/**
 * Creating an event in the past makes no sense (it could never be booked). The rule sits on
 * the field, after its transform, so it only ever sees a real Date: zod 4 runs object-level
 * refinements even when a field inside has already failed.
 */
const createEventSchema = baseEventSchema.extend({
  startsAt: isoDate.refine((d) => d.getTime() > Date.now(), "Start time must be in the future")
});

/** True when both values parsed; object refinements also run on fields that failed. */
const bothParsed = <T>(a: T | undefined, b: T | undefined, ok: (v: unknown) => boolean) =>
  ok(a) && ok(b);
const isDate = (v: unknown) => v instanceof Date && !Number.isNaN(v.getTime());
const isNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);

/**
 * Update: any detail except seatsAvailable, which bookings and add-seats own (a PUT would
 * overwrite seats sold since the form was opened). Strict, so unknown fields are refused
 * rather than silently dropped.
 */
const updateEventSchema = baseEventSchema.omit({ seatsAvailable: true }).partial().strict();

const addSeatsSchema = z.object({
  seats: z
    .number({ error: "Seat count must be a number" })
    .int("Seat count must be a whole number")
    .min(1, "You must add at least one seat")
    .max(INT4_MAX, "Too many seats")
});

const listSchema = z.object({
  includePast: z.enum(["true", "false"]).optional()
});

export const SEARCH_LIMIT_MAX = 100;

const searchSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.enum(CATEGORIES).optional(),
    dateFrom: isoDate.optional(),
    dateTo: isoDate.optional(),
    priceMin: z.coerce.number().nonnegative().optional(),
    priceMax: z.coerce.number().nonnegative().optional(),
    limit: z.coerce.number().int().min(1).max(SEARCH_LIMIT_MAX).default(SEARCH_LIMIT_MAX)
  })
  .refine((f) => !bothParsed(f.dateFrom, f.dateTo, isDate) || f.dateFrom! <= f.dateTo!, {
    path: ["dateFrom"],
    message: "dateFrom must not be after dateTo"
  })
  .refine((f) => !bothParsed(f.priceMin, f.priceMax, isNumber) || f.priceMin! <= f.priceMax!, {
    path: ["priceMin"],
    message: "priceMin must not be above priceMax"
  });

/** Event catalogue and seat inventory: mounted under /api/events, behind requireAuth. */
export const eventsRouter = Router();
eventsRouter.param("id", validateIdParam);

eventsRouter.post("/", requireAdmin, async (req, res, next) => {
  try {
    const input = createEventSchema.parse(req.body);
    res.status(201).json({ event: await eventsService.create(input) });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const includePast = listSchema.parse(req.query).includePast === "true";
    if (includePast && req.auth?.role !== "admin") {
      throw new ForbiddenError("Only admins can list past events");
    }
    res.json({
      events: includePast ? await eventsService.listAll() : await eventsService.listUpcoming()
    });
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/search", async (req, res, next) => {
  try {
    const filters = searchSchema.parse(req.query);
    res.json({ events: await eventsService.search(filters) });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post("/:id/add-seats", requireAdmin, async (req, res, next) => {
  try {
    const { seats } = addSeatsSchema.parse(req.body);
    res.json({ event: await eventsService.addSeats(req.params.id!, seats) });
  } catch (err) {
    next(err);
  }
});

eventsRouter.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    const patch = updateEventSchema.parse(req.body);
    res.json({ event: await eventsService.update(req.params.id!, patch) });
  } catch (err) {
    next(err);
  }
});

eventsRouter.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    await eventsService.delete(req.params.id!);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
