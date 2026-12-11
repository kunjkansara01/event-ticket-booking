import type { NextFunction, Request, Response } from "express";
import { ValidationError } from "./errors.js";

/** Largest value a Postgres INTEGER (int4) column holds. */
export const INT4_MAX = 2_147_483_647;

/** Largest value a NUMERIC(10, 2) column holds. */
export const PRICE_MAX = 99_999_999.99;

// Any 8-4-4-4-12 hex id (deliberately not version-checked, so the nil UUID used in tests
// for "unknown id" still reaches the 404 path).
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string) => UUID_RE.test(value);

/**
 * `router.param("id", validateIdParam)`: rejects a malformed `:id` at the edge with a 400,
 * instead of letting Postgres fail the cast (22P02) deep inside a query.
 */
export function validateIdParam(
  _req: Request,
  _res: Response,
  next: NextFunction,
  id: string
): void {
  next(isUuid(id) ? undefined : new ValidationError("Invalid id: expected a UUID"));
}
