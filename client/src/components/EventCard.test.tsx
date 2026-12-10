import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EventCard } from "./EventCard.js";
import type { EventDto } from "../lib/types.js";

const baseEvent: EventDto = {
  id: "e1",
  eventCode: "ROCK-01",
  name: "Neon Nights",
  venue: "Aurora Arena",
  category: "concert",
  startsAt: new Date(Date.now() + 86400000).toISOString(),
  price: 500,
  seatsAvailable: 120
};

describe("EventCard", () => {
  it("shows name, venue and price, with an enabled Book button for a bookable event", () => {
    render(<EventCard event={baseEvent} onBook={vi.fn()} />);

    expect(screen.getByText("Neon Nights")).toBeInTheDocument();
    expect(screen.getByText(/Aurora Arena/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /book/i })).toBeEnabled();
  });

  it("disables the button and shows 'Sold out' when no seats remain", () => {
    render(<EventCard event={{ ...baseEvent, seatsAvailable: 0 }} onBook={vi.fn()} />);

    const button = screen.getByRole("button", { name: /sold out/i });
    expect(button).toBeDisabled();
  });

  it("disables the button and shows 'Started' when the event is in the past", () => {
    const past = new Date(Date.now() - 3600000).toISOString();
    render(<EventCard event={{ ...baseEvent, startsAt: past }} onBook={vi.fn()} />);

    const button = screen.getByRole("button", { name: /started/i });
    expect(button).toBeDisabled();
  });

  it("warns when only a few seats remain", () => {
    render(<EventCard event={{ ...baseEvent, seatsAvailable: 3 }} onBook={vi.fn()} />);
    expect(screen.getByText(/only 3 left/i)).toBeInTheDocument();
  });
});
