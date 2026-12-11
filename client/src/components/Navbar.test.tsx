import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App.js";
import { mockApi } from "../test/render.js";

/** Finding 15: on phones the links and Log out collapse into a menu instead of overflowing. */
const ADMIN = { id: "a1", name: "Admin", email: "admin@example.com", role: "admin" as const };

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function renderSignedIn() {
  localStorage.setItem("token", "valid");
  window.history.pushState({}, "", "/events");
  mockApi({
    "/api/auth/me": { status: 200, body: { user: ADMIN } },
    "/api/events": { status: 200, body: { events: [] } },
    "/api/bookings/me": { status: 200, body: { bookings: [] } }
  });
  render(<App />);
  return screen.findByRole("button", { name: /open menu/i });
}

describe("Navbar mobile menu", () => {
  it("opens a menu with every link and Log out, then closes after navigating", async () => {
    const toggle = await renderSignedIn();
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("navigation", { name: /mobile/i });
    for (const name of [/explore/i, /my bookings/i, /admin/i]) {
      expect(within(menu).getByRole("link", { name })).toBeInTheDocument();
    }
    expect(within(menu).getByRole("button", { name: /log out/i })).toBeInTheDocument();

    await userEvent.click(within(menu).getByRole("link", { name: /my bookings/i }));
    await waitFor(() => expect(window.location.pathname).toBe("/bookings"));
    await waitFor(() => expect(screen.queryByRole("navigation", { name: /mobile/i })).not.toBeInTheDocument());
  });

  it("closes on Escape and gives focus back to the toggle", async () => {
    const toggle = await renderSignedIn();
    await userEvent.click(toggle);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("navigation", { name: /mobile/i })).not.toBeInTheDocument());
    expect(toggle).toHaveFocus();
  });
});
