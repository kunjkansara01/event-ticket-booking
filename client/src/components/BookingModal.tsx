import { useRef, useState } from "react";
import type { EventDto } from "../lib/types.js";
import { totalPrice } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { prefersReducedMotion } from "../lib/motion.js";
import { CategoryAccent, CategoryBadge } from "./CategoryBadge.js";
import { CountUp } from "./fx/CountUp.js";
import { Modal } from "./Modal.js";

interface Props {
  event: EventDto;
  busy: boolean;
  onConfirm: (tickets: number) => void;
  onClose: () => void;
}

export function BookingModal({ event, busy, onConfirm, onClose }: Props) {
  const [tickets, setTickets] = useState(1);
  const max = event.seatsAvailable;
  const clamp = (n: number) => Math.min(max, Math.max(1, n));
  const total = totalPrice(event.price, tickets);

  // Odometer-style roll of the ticket count: the new number drops in from
  // above when stepping up and rises from below when stepping down.
  const countRef = useRef<HTMLInputElement>(null);
  const roll = (direction: 1 | -1) => {
    const el = countRef.current;
    if (!el || typeof el.animate !== "function" || prefersReducedMotion()) return;
    el.animate(
      [
        { transform: `translateY(${direction * -80}%) rotate(${direction * -8}deg)`, opacity: 0 },
        { transform: "translateY(0) rotate(0)", opacity: 1 }
      ],
      { duration: 320, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
    );
  };

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <div className="relative mb-5 overflow-hidden rounded-xl border-2 border-ink bg-paper px-4 pb-4 pt-6">
        <CategoryAccent category={event.category} />
        <div className="flex items-start justify-between gap-3">
          <div className="font-display text-lg font-extrabold leading-tight text-ink">{event.name}</div>
          <CategoryBadge category={event.category} />
        </div>
        <div className="mt-1 text-sm font-medium text-ink-soft">{event.venue}</div>
        <div className="text-sm text-ink-mute">{formatDateTime(event.startsAt)}</div>
      </div>

      <label htmlFor="tickets" className="label">
        Number of tickets
      </label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Decrease tickets"
          className="btn-ghost size-12 rounded-full p-0 text-xl before:rounded-full after:rounded-full"
          onClick={() => {
            setTickets((t) => clamp(t - 1));
            roll(-1);
          }}
          disabled={tickets <= 1}
        >
          −
        </button>
        {/* The frame carries the field styling and clips the rolling digits. */}
        <div className="relative h-12 w-20 overflow-hidden rounded-xl border-2 border-ink bg-white focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ultra">
          <input
            ref={countRef}
            id="tickets"
            type="number"
            className="h-full w-full bg-transparent text-center font-display text-2xl font-extrabold text-ink tabular-nums outline-none focus-visible:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            value={tickets}
            min={1}
            max={max}
            onChange={(e) => setTickets(clamp(Number(e.target.value) || 1))}
          />
        </div>
        <button
          type="button"
          aria-label="Increase tickets"
          className="btn-ghost size-12 rounded-full p-0 text-xl before:rounded-full after:rounded-full"
          onClick={() => {
            setTickets((t) => clamp(t + 1));
            roll(1);
          }}
          disabled={tickets >= max}
        >
          +
        </button>
        <span className="ml-auto text-xs font-semibold text-ink-mute">{max} available</span>
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl border-2 border-ink bg-sun px-4 py-3">
        <span className="text-sm font-semibold text-ink">
          {tickets} × {formatPrice(event.price)}
        </span>
        <span data-testid="total-price" className="font-display text-2xl font-extrabold tabular-nums text-ink">
          {/* Screen readers get the exact total; the count-up is visual only. */}
          <span className="sr-only" aria-live="polite">
            {formatPrice(total)}
          </span>
          <CountUp value={total} format={formatPrice} aria-hidden />
        </span>
      </div>

      <div className="mt-6 flex gap-3">
        <button className="btn-ghost flex-1" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className="btn-cta flex-1" onClick={() => onConfirm(tickets)} disabled={busy}>
          {busy ? "Booking…" : "Confirm booking"}
        </button>
      </div>
    </Modal>
  );
}
