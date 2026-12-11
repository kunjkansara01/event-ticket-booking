import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "./AdminPage.js";
import { EventsPage } from "./EventsPage.js";
import { MyBookingsPage } from "./MyBookingsPage.js";
import { mockApi, renderWithProviders } from "../test/render.js";

/** Finding 26: a failed load must say so (and offer a retry), never pose as "nothing here". */
const serverError = { status: 500, body: { error: { code: "INTERNAL", message: "Something went wrong" } } };

afterEach(() => vi.unstubAllGlobals());

describe("error states", () => {
  it("My Bookings: shows an error with Try again instead of 'No bookings yet'", async () => {
    mockApi({ "/api/bookings/me": [serverError, { status: 200, body: { bookings: [] } }] });
    renderWithProviders(<MyBookingsPage />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/couldn.t load your bookings/i);
    expect(screen.queryByText(/no bookings yet/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it("Admin: shows an error instead of 'No events yet'", async () => {
    mockApi({ "/api/events": serverError });
    renderWithProviders(<AdminPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load events/i);
    expect(screen.queryByText(/no events yet/i)).not.toBeInTheDocument();
  });

  it("Events: a rejected search shows the API's reason", async () => {
    mockApi({
      "/api/events": {
        status: 400,
        body: {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request",
            details: [{ path: "dateFrom", message: "dateFrom must not be after dateTo" }]
          }
        }
      }
    });
    renderWithProviders(<EventsPage />);

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("dateFrom must not be after dateTo")
    );
  });
});
