import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EventsPage } from "./EventsPage.js";
import { mockApi, renderWithProviders } from "../test/render.js";

/**
 * The search API filters by name, venue, category, date range and price range. The page
 * must offer each of them, and send each to its own query parameter.
 */
const noEvents = { status: 200, body: { events: [] } };

afterEach(() => vi.unstubAllGlobals());

function renderPage() {
  const fetchSpy = mockApi({ "/api/events": noEvents, "/api/events/search": noEvents });
  renderWithProviders(<EventsPage />);
  /** Query parameters of the most recent search request. */
  const lastSearch = () => {
    const urls = fetchSpy.mock.calls
      .map(([input]) => new URL(String(input), "http://localhost"))
      .filter((u) => u.pathname === "/api/events/search");
    return urls.at(-1)?.searchParams;
  };
  return { lastSearch };
}

describe("events search filters", () => {
  it("searches by venue through its own venue parameter", async () => {
    const { lastSearch } = renderPage();

    await userEvent.type(screen.getByLabelText(/venue/i), "Prithvi");

    await waitFor(() => expect(lastSearch()?.get("venue")).toBe("Prithvi"));
    expect(lastSearch()?.has("name")).toBe(false);
  });

  it("sends the search box as the event name only", async () => {
    const { lastSearch } = renderPage();

    await userEvent.type(screen.getByLabelText(/^search/i), "Hamlet");

    await waitFor(() => expect(lastSearch()?.get("name")).toBe("Hamlet"));
    expect(lastSearch()?.has("venue")).toBe(false);
  });

  it("filters by a minimum price", async () => {
    const { lastSearch } = renderPage();

    await userEvent.type(screen.getByLabelText(/min price/i), "500");

    await waitFor(() => expect(lastSearch()?.get("priceMin")).toBe("500"));
  });

  it("clears every filter, venue and min price included", async () => {
    renderPage();
    const venue = screen.getByLabelText(/venue/i);
    const minPrice = screen.getByLabelText(/min price/i);
    await userEvent.type(venue, "Prithvi");
    await userEvent.type(minPrice, "500");

    await userEvent.click(screen.getByRole("button", { name: /clear/i }));

    expect(venue).toHaveValue("");
    expect(minPrice).toHaveValue(null);
  });
});
