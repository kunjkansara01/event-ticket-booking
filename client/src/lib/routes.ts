import type { User } from "./types.js";

export type Access = "public" | "user" | "admin";

/** Who may see each route. Anything not listed is unknown and goes to /events. */
export const ROUTE_ACCESS: Record<string, Access> = {
  "/login": "public",
  "/register": "public",
  "/events": "user",
  "/bookings": "user",
  "/admin": "admin"
};

export const canView = (access: Access, user: User | null) =>
  access === "public" || (!!user && (access === "user" || user.role === "admin"));

export interface Redirect {
  to: string;
  state?: { from: string };
}

/** Where the current URL must send the visitor, or null to stay. Pure, so it can be tested. */
export function redirectFor(pathname: string, user: User | null, loading: boolean): Redirect | null {
  const access = ROUTE_ACCESS[pathname];
  if (!access) return { to: "/events" };
  if (loading || canView(access, user)) return null;
  return user ? { to: "/events" } : { to: "/login", state: { from: pathname } };
}
