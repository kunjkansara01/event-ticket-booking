import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../errors.js";
import { verifyToken } from "./jwt.js";

export interface AuthenticatedRequest extends Request {
  auth?: { userId: string; role: "user" | "admin" };
}

/** Requires a valid `Authorization: Bearer <jwt>` header. */
export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new UnauthorizedError());
    return;
  }
  try {
    const payload = verifyToken(header.slice("Bearer ".length));
    req.auth = { userId: payload.sub, role: payload.role };
    next();
  } catch {
    next(new UnauthorizedError("INVALID_TOKEN", "Invalid or expired token"));
  }
}

/** Requires requireAuth to have run, and the user to be an admin. */
export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (req.auth?.role !== "admin") {
    next(new ForbiddenError("Admin access required"));
    return;
  }
  next();
}
