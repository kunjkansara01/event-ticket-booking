import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BookingModal } from "./BookingModal.js";
import type { EventDto } from "../lib/types.js";

const event: EventDto = {
  id: "e1",
  eventCode: "ROCK-01",
  name: "Neon Nights",
  venue: "Aurora Arena",
  category: "concert",
  startsAt: new Date(Date.now() + 86400000).toISOString(),
  price: 500,
  seatsAvailable: 4
};

function setup(onConfirm = vi.fn()) {
  render(
    <BookingModal event={event} onConfirm={onConfirm} onClose={vi.fn()} busy={false} />
  );
  return onConfirm;
}

describe("BookingModal", () => {
  it("starts at 1 ticket and shows the single-ticket total", () => {
    setup();
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(1);
    expect(screen.getByTestId("total-price")).toHaveTextContent("500");
  });

  it("recomputes the total as the ticket count changes", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /increase/i }));
    await userEvent.click(screen.getByRole("button", { name: /increase/i }));
    expect(screen.getByTestId("total-price")).toHaveTextContent("1,500");
  });

  it("never steps below 1 or above the seats available", async () => {
    setup();
    const decrease = screen.getByRole("button", { name: /decrease/i });
    const increase = screen.getByRole("button", { name: /increase/i });

    await userEvent.click(decrease);
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(1);

    for (let i = 0; i < 10; i++) await userEvent.click(increase);
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(4);
  });

  it("confirms with the chosen ticket count", async () => {
    const onConfirm = setup();
    await userEvent.click(screen.getByRole("button", { name: /increase/i }));
    await userEvent.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(onConfirm).toHaveBeenCalledWith(2);
  });
});

describe("BookingModal total count-up", () => {
  it("settles the visible (animated) total on the exact new value", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /increase/i }));
    await userEvent.click(screen.getByRole("button", { name: /increase/i }));
    const visible = screen.getByTestId("total-price").querySelector("[aria-hidden]");
    await waitFor(() => expect(visible).toHaveTextContent("1,500"), { timeout: 2000 });
  });
});
