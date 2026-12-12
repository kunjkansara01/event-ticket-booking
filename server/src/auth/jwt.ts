import jwt from "jsonwebtoken";
import { config } from "../config.js";

export interface TokenPayload {
  sub: string;
  role: "user" | "admin";
}

/** One algorithm, pinned on both sides: a token signed any other way is rejected. */
const ALGORITHM = "HS256";

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: config.jwtExpiresIn
  });
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHM] });
  if (typeof decoded === "string" || !decoded.sub) {
    throw new Error("Malformed token payload");
  }
  return { sub: decoded.sub, role: (decoded as { role: "user" | "admin" }).role };
}
