import { useState } from "react";
import type { EventDto } from "../lib/types.js";
import { totalPrice } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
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

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <div className="mb-5 rounded-xl border border-white/8 bg-ink-800/60 p-4">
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
          onClick={() => setTickets((t) => clamp(t - 1))}
          disabled={tickets <= 1}
        >
          −
        </button>
        <input
          id="tickets"
          type="number"
          className="input w-20 text-center font-display text-lg font-bold"
          value={tickets}
          min={1}
          max={max}
          onChange={(e) => setTickets(clamp(Number(e.target.value) || 1))}
        />
        <button
          type="button"
          aria-label="Increase tickets"
          className="btn-ghost h-11 w-11 text-lg"
          onClick={() => setTickets((t) => clamp(t + 1))}
          disabled={tickets >= max}
        >
          +
        </button>
        <span className="ml-auto text-xs text-zinc-500">{max} available</span>
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl bg-lime-400/10 px-4 py-3">
        <span className="text-sm text-zinc-300">
          {tickets} × {formatPrice(event.price)}
        </span>
        <span
          data-testid="total-price"
          className="font-display text-xl font-extrabold text-lime-300"
        >
          {formatPrice(totalPrice(event.price, tickets))}
        </span>
      </div>

      <div className="mt-5 flex gap-3">
        <button className="btn-ghost flex-1" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          className="btn-primary flex-1"
          onClick={() => onConfirm(tickets)}
          disabled={busy}
        >
          {busy ? "Booking…" : "Confirm booking"}
        </button>
      </div>
    </Modal>
  );
}
