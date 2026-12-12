import type { NextFunction, Request, Response } from "express";
import pg from "pg";
import { ZodError } from "zod";

/** Domain error carrying an HTTP status and a stable machine-readable code. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request") {
    super(400, "VALIDATION_ERROR", message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = "UNAUTHORIZED", message = "Authentication required") {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do that") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(404, "NOT_FOUND", message);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string) {
    super(409, code, message);
  }
}

type ErrorReply = [status: number, code: string, message: string];

/** True when `err` is Postgres' unique_violation (23505), optionally on one named constraint. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  return (
    err instanceof pg.DatabaseError &&
    err.code === "23505" &&
    (constraint === undefined || err.constraint === constraint)
  );
}

/**
 * Postgres errors that only a request can cause (a malformed value, a character text can't
 * hold, a number out of range, a uniqueness or reference race), mapped to client errors.
 * Anything else stays a 500.
 */
const PG_CLIENT_ERRORS: Record<string, ErrorReply> = {
  "22P02": [400, "INVALID_INPUT", "A value has the wrong format"],
  // character_not_in_repertoire: raised for a NUL byte (\u0000) in any text value.
  "22021": [400, "INVALID_CHARACTER", "A text value contains a character that isn't allowed"],
  "22003": [400, "OUT_OF_RANGE", "A number is out of range"],
  "23505": [409, "CONFLICT", "That conflicts with an existing record"],
  "23503": [409, "REFERENCE_CONFLICT", "A related record is missing or still in use"]
};

/** express.json (body-parser) failures carry a `type`; map the ones a client causes. */
const BODY_PARSER_ERRORS: Record<string, ErrorReply> = {
  "entity.parse.failed": [400, "MALFORMED_JSON", "The request body is not valid JSON"],
  "entity.too.large": [413, "PAYLOAD_TOO_LARGE", "The request body is too large"]
};

interface HttpLikeError {
  status: number;
  type?: string;
}

const isHttpLikeError = (err: unknown): err is HttpLikeError =>
  typeof err === "object" && err !== null && typeof (err as HttpLikeError).status === "number";

function sendError(res: Response, [status, code, message]: ErrorReply): void {
  res.status(status).json({ error: { code, message } });
}

/** Central error → HTTP mapping. Keeps controllers free of status-code noise. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
        details: err.issues.map((i) => ({
          path: i.path.map(String).join("."),
          message: i.message
        }))
      }
    });
    return;
  }
  if (err instanceof AppError) {
    sendError(res, [err.status, err.code, err.message]);
    return;
  }
  if (err instanceof pg.DatabaseError && err.code && PG_CLIENT_ERRORS[err.code]) {
    sendError(res, PG_CLIENT_ERRORS[err.code]!);
    return;
  }
  if (isHttpLikeError(err) && err.status >= 400 && err.status < 500) {
    const known = err.type ? BODY_PARSER_ERRORS[err.type] : undefined;
    sendError(res, known ?? [err.status, "BAD_REQUEST", "The request could not be processed"]);
    return;
  }
  console.error(err);
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Something went wrong" }
  });
}
