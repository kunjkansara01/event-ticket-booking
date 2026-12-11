import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../errors.js";
import { isUuid } from "../validation.js";
import { verifyToken } from "./jwt.js";
import { toPublicUser, usersRepo, type PublicUser } from "./users.repo.js";

export interface AuthenticatedRequest extends Request {
  auth?: { userId: string; role: "user" | "admin"; user: PublicUser };
}

const invalidToken = () => new UnauthorizedError("INVALID_TOKEN", "Invalid or expired token");

/**
 * Requires a valid `Authorization: Bearer <jwt>` header for a user who still exists.
 * The token only proves identity: the role is read from the database on every request, so
 * demoting or deleting an account takes effect at once, not when the token expires.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new UnauthorizedError());
    return;
  }
  let userId: string;
  try {
    userId = verifyToken(header.slice("Bearer ".length)).sub;
  } catch {
    next(invalidToken());
    return;
  }
  try {
    const row = isUuid(userId) ? await usersRepo.findById(userId) : null;
    if (!row) {
      next(invalidToken());
      return;
    }
    const user = toPublicUser(row);
    req.auth = { userId: user.id, role: user.role, user };
    next();
  } catch (err) {
    next(err);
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
