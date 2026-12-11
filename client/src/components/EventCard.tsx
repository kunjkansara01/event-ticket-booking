import type { EventDto } from "../lib/types.js";
import { hasStarted, isSoldOut } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { categoryTint } from "../lib/categoryTheme.js";
import { CategoryAccent, CategoryBadge } from "./CategoryBadge.js";
import { SeatMeter } from "./SeatMeter.js";

interface Props {
  event: EventDto;
  onBook: (event: EventDto) => void;
}

export function EventCard({ event, onBook }: Props) {
  const soldOut = isSoldOut(event);
  const started = hasStarted(event);
  const bookable = !soldOut && !started;
  const lowSeats = bookable && event.seatsAvailable <= 10;

  return (
    <article className="card card-lift group relative isolate flex flex-col gap-4 overflow-hidden p-5">
      <CategoryAccent category={event.category} />
      {/* Category-coloured bloom that fades in under the accent on hover. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-32 bg-linear-to-b ${categoryTint[event.category]} to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100`}
      />

      <div className="flex items-start justify-between gap-3">
        <CategoryBadge category={event.category} />
        <span className="font-mono text-[11px] tracking-wider text-zinc-600">
          {event.eventCode}
        </span>
      </div>

      <div className="flex-1">
        <h3 className="font-display text-lg font-bold leading-snug text-white">
          {event.name}
        </h3>
        <p className="mt-1 text-sm text-zinc-400">📍 {event.venue}</p>
        <p className="mt-0.5 text-sm text-zinc-500">🗓 {formatDateTime(event.startsAt)}</p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className={lowSeats ? "font-semibold text-amber-300" : "text-zinc-500"}>
            {soldOut
              ? "No seats left"
              : lowSeats
                ? `Only ${event.seatsAvailable} left!`
                : `${event.seatsAvailable} seats available`}
          </span>
          <span className="font-display text-lg font-bold text-white">
            {formatPrice(event.price)}
          </span>
        </div>
        <SeatMeter seats={event.seatsAvailable} />
      </div>

      <button
        className="btn-primary w-full"
        disabled={!bookable}
        onClick={() => onBook(event)}
      >
        {started ? "Started" : soldOut ? "Sold out" : "Book tickets"}
        {bookable && (
          <span
            aria-hidden
            className="transition-[translate] duration-300 ease-out-quint group-hover:translate-x-1"
          >
            →
          </span>
        )}
      </button>
    </article>
  );
}
