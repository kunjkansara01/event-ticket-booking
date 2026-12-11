import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("edits an event without sending seatsAvailable (finding 21)", async () => {
    const fetchSpy = mockApi({
      "/api/events": { status: 200, body: { events: [event({})] } },
      "/api/events/e1": { status: 200, body: { event: event({ name: "Renamed Gig" }) } }
    });
    renderWithProviders(<AdminPage />);

    const table = await screen.findByRole("table");
    await userEvent.click(within(table).getByRole("button", { name: /edit/i }));
    const dialog = await screen.findByRole("dialog");
    // Seats are shown for reference but cannot be typed over here.
    expect(within(dialog).queryByRole("spinbutton", { name: /^seats$/i })).not.toBeInTheDocument();

    const name = within(dialog).getByLabelText(/name/i);
    await userEvent.clear(name);
    await userEvent.type(name, "Renamed Gig");
    await userEvent.click(within(dialog).getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(fetchSpy.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(true));
    const [, init] = fetchSpy.mock.calls.find(([, i]) => i?.method === "PUT")!;
    const body = JSON.parse(String(init!.body));
    expect(body).toMatchObject({ name: "Renamed Gig" });
    expect(body).not.toHaveProperty("seatsAvailable");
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
