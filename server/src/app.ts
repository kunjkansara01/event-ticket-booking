import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { authRouter } from "./auth/auth.routes.js";
import { eventsRouter } from "./events/events.routes.js";
import { bookingsRouter, eventBookingRouter } from "./bookings/bookings.routes.js";
import { config } from "./config.js";
import { errorHandler } from "./errors.js";

export interface AppOptions {
  corsOrigins: string[];
  authRateLimit: { windowMs: number; limit: number };
}

/** Build the Express application (no network binding — testable with Supertest). */
export function buildApp(options: Partial<AppOptions> = {}): express.Express {
  const { corsOrigins, authRateLimit } = { ...config, ...options };
  const app = express();
  if (config.trustProxy !== undefined) {
    const hops = Number(config.trustProxy);
    app.set("trust proxy", Number.isNaN(hops) ? config.trustProxy : hops);
  }
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(
    "/api/auth",
    rateLimit({
      ...authRateLimit,
      skipSuccessfulRequests: true,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: { code: "RATE_LIMITED", message: "Too many attempts. Try again later." }
        });
      }
    }),
    authRouter
  );
  app.use("/api/events", eventBookingRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/bookings", bookingsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });
  app.use(errorHandler);

  return app;
}
