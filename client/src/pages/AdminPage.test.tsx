import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "./AdminPage.js";
import { mockApi, renderWithProviders } from "../test/render.js";
import type { EventDto } from "../lib/types.js";

const day = 86_400_000;
const event = (over: Partial<EventDto>): EventDto => ({
  id: "e1",
  eventCode: "CODE-1",
  name: "Upcoming Gig",
  venue: "Aurora Arena",
  category: "concert",
  startsAt: new Date(Date.now() + 7 * day).toISOString(),
  price: 500,
  seatsAvailable: 40,
  ...over
});

afterEach(() => vi.unstubAllGlobals());

describe("AdminPage", () => {
  it("asks for past events too and marks them as past (finding 17)", async () => {
    const fetchSpy = mockApi({
      "/api/events": {
        status: 200,
        body: {
          events: [
            event({}),
            event({ id: "e2", eventCode: "OLD-1", name: "Old Gig", startsAt: new Date(Date.now() - 2 * day).toISOString() })
          ]
        }
      }
    });

    renderWithProviders(<AdminPage />);

    const table = await screen.findByRole("table");
    expect(String(fetchSpy.mock.calls[0]![0])).toContain("/api/events?includePast=true");

    const pastRow = within(table).getByText("Old Gig").closest("tr")!;
    expect(within(pastRow).getByText(/past/i)).toBeInTheDocument();
    // Adding seats to an event that already happened is meaningless.
    expect(within(pastRow).queryByRole("button", { name: /seats/i })).not.toBeInTheDocument();

    const upcomingRow = within(table).getByText("Upcoming Gig").closest("tr")!;
    expect(within(upcomingRow).getByRole("button", { name: /seats/i })).toBeInTheDocument();
  });

  it("also renders each event as a card for phones, with the same actions (finding 15)", async () => {
    mockApi({ "/api/events": { status: 200, body: { events: [event({})] } } });
    renderWithProviders(<AdminPage />);

    const list = await screen.findByRole("list", { name: /events/i });
    const card = within(list).getByRole("listitem");
    expect(within(card).getByText("Upcoming Gig")).toBeInTheDocument();
    for (const name of [/seats/i, /edit/i, /delete/i]) {
      expect(within(card).getByRole("button", { name })).toBeInTheDocument();
    }
  });
});
