import { useRef, useState } from "react";
import type { EventDto } from "../lib/types.js";
import { totalPrice } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { prefersReducedMotion, useCountUp } from "../lib/motion.js";
import { CategoryAccent } from "./CategoryBadge.js";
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
  const shownTotal = useCountUp(total);

  // Odometer-style roll of the ticket count: the new number slides in from
  // below when stepping up and from above when stepping down.
  const countRef = useRef<HTMLInputElement>(null);
  const roll = (direction: 1 | -1) => {
    const el = countRef.current;
    if (!el || typeof el.animate !== "function" || prefersReducedMotion()) return;
    el.animate(
      [
        { transform: `translateY(${direction * 70}%)`, opacity: 0 },
        { transform: "translateY(0)", opacity: 1 }
      ],
      { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  };

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <div className="relative mb-5 overflow-hidden rounded-xl border border-white/8 bg-ink-800/60 p-4">
        <CategoryAccent category={event.category} />
        <div className="font-display font-bold text-white">{event.name}</div>
        <div className="mt-1 text-sm text-zinc-400">{event.venue}</div>
        <div className="text-sm text-zinc-500">{formatDateTime(event.startsAt)}</div>
      </div>

      <label htmlFor="tickets" className="label">
        Number of tickets
      </label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Decrease tickets"
          className="btn-ghost h-11 w-11 text-lg"
          onClick={() => {
            setTickets((t) => clamp(t - 1));
            roll(-1);
          }}
          disabled={tickets <= 1}
        >
          −
        </button>
        {/* The frame carries the field styling and clips the rolling digits. */}
        <div className="relative h-11 w-20 overflow-hidden rounded-xl border border-white/10 bg-ink-800/70 transition-colors focus-within:border-lime-400/60 focus-within:ring-2 focus-within:ring-lime-400/20">
          <input
            ref={countRef}
            id="tickets"
            type="number"
            className="h-full w-full bg-transparent text-center font-display text-lg font-bold text-zinc-100 tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            value={tickets}
            min={1}
            max={max}
            onChange={(e) => setTickets(clamp(Number(e.target.value) || 1))}
          />
        </div>
        <button
          type="button"
          aria-label="Increase tickets"
          className="btn-ghost h-11 w-11 text-lg"
          onClick={() => {
            setTickets((t) => clamp(t + 1));
            roll(1);
          }}
          disabled={tickets >= max}
        >
          +
        </button>
        <span className="ml-auto text-xs text-zinc-500">{max} available</span>
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl border border-lime-400/15 bg-lime-400/10 px-4 py-3 shadow-[inset_0_0_24px_-12px_rgba(163,230,53,0.5)]">
        <span className="text-sm text-zinc-300">
          {tickets} × {formatPrice(event.price)}
        </span>
        <span
          data-testid="total-price"
          className="font-display text-xl font-extrabold tabular-nums text-lime-300"
        >
          {/* Screen readers get the exact total once; the count-up is visual only. */}
          <span className="sr-only" aria-live="polite">
            {formatPrice(total)}
          </span>
          <span aria-hidden>{formatPrice(shownTotal)}</span>
        </span>
      </div>

      <div className="mt-5 flex gap-3">
        <button className="btn-ghost flex-1" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          className="btn-cta flex-1"
          onClick={() => onConfirm(tickets)}
          disabled={busy}
        >
          {busy ? "Booking…" : "Confirm booking"}
        </button>
      </div>
    </Modal>
  );
}
