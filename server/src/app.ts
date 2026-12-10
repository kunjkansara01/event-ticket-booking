import express from "express";
import cors from "cors";
import { authRouter } from "./auth/auth.routes.js";
import { eventsRouter } from "./events/events.routes.js";
import { bookingsRouter, eventBookingRouter } from "./bookings/bookings.routes.js";
import { errorHandler } from "./errors.js";

/** Build the Express application (no network binding — testable with Supertest). */
export function buildApp(): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/events", eventBookingRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/bookings", bookingsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });
  app.use(errorHandler);

  return app;
}
