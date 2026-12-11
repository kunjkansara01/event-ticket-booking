import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.js";

/**
 * Finding 14: redirecting away from a protected page (stale token, logout) used to render
 * <Navigate> inside the AnimatePresence exit tree, which re-fired on every re-render of the
 * exiting page: "Maximum update depth exceeded".
 */
const USER = { id: "u1", name: "Demo User", email: "demo@example.com", role: "user" as const };

function mockApi(routes: Record<string, { status: number; body: unknown }>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input), "http://localhost").pathname;
      const hit = routes[path] ?? { status: 404, body: { error: { code: "NOT_FOUND", message: "nope" } } };
      return new Response(JSON.stringify(hit.body), {
        status: hit.status,
        headers: { "Content-Type": "application/json" }
      });
    })
  );
}

const depthErrors = (spy: ReturnType<typeof vi.spyOn>) =>
  spy.mock.calls.filter((args: unknown[]) => String(args[0]).includes("Maximum update depth"));

const settle = () => new Promise((r) => setTimeout(r, 400));

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // Throwing stops the loop (in jsdom it never ends on its own) so the test fails fast.
  consoleError = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    if (String(args[0]).includes("Maximum update depth")) throw new Error("redirect loop detected");
  });
});
afterEach(() => {
  consoleError.mockRestore();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("route guard", () => {
  it("sends a stale token to /login without a redirect loop", async () => {
    localStorage.setItem("token", "stale.or.garbage");
    window.history.pushState({}, "", "/bookings");
    mockApi({
      "/api/auth/me": { status: 401, body: { error: { code: "INVALID_TOKEN", message: "Invalid or expired token" } } }
    });

    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe("/login"));
    await settle();
    expect(depthErrors(consoleError)).toHaveLength(0);
  });

  it("logs out from a protected page without a redirect loop", async () => {
    localStorage.setItem("token", "valid");
    window.history.pushState({}, "", "/events");
    mockApi({
      "/api/auth/me": { status: 200, body: { user: USER } },
      "/api/events": { status: 200, body: { events: [] } },
      "/api/events/search": { status: 200, body: { events: [] } }
    });

    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: /log out/i }));
    await waitFor(() => expect(window.location.pathname).toBe("/login"));
    await settle();
    expect(depthErrors(consoleError)).toHaveLength(0);
  });

  it("an expired session mid-use (401) clears the token and goes to /login (finding 26)", async () => {
    localStorage.setItem("token", "was-valid");
    window.history.pushState({}, "", "/bookings");
    mockApi({
      "/api/auth/me": { status: 200, body: { user: USER } },
      "/api/bookings/me": { status: 401, body: { error: { code: "INVALID_TOKEN", message: "Invalid or expired token" } } }
    });

    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe("/login"));
    expect(localStorage.getItem("token")).toBeNull();
    // ...and after signing back in it returns to the page it was on.
    expect(await screen.findByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });

  it("a wrong password on the login form is not treated as an expired session", async () => {
    window.history.pushState({}, "", "/login");
    mockApi({
      "/api/auth/login": { status: 401, body: { error: { code: "INVALID_CREDENTIALS", message: "Incorrect email or password" } } }
    });

    render(<App />);
    await userEvent.type(await screen.findByLabelText(/email/i), "demo@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(await screen.findByText(/incorrect email or password/i)).toBeInTheDocument();
  });

  it("redirects an unknown route to /events without a loop", async () => {
    localStorage.setItem("token", "valid");
    window.history.pushState({}, "", "/does-not-exist");
    mockApi({
      "/api/auth/me": { status: 200, body: { user: USER } },
      "/api/events": { status: 200, body: { events: [] } }
    });

    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe("/events"));
    await settle();
    expect(depthErrors(consoleError)).toHaveLength(0);
  });
});
