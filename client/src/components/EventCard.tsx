import type { EventDto } from "../lib/types.js";
import { hasStarted, isSoldOut } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { categoryTint } from "../lib/categoryTheme.js";
import { CategoryAccent, CategoryBadge } from "./CategoryBadge.js";
import { SeatMeter } from "./SeatMeter.js";
import { TiltCard } from "./fx/TiltCard.js";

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
    <TiltCard
      as="article"
      amplitude={7}
      className="card group relative isolate flex flex-col gap-4 overflow-hidden p-5 pt-7 will-change-transform"
    >
      <CategoryAccent category={event.category} />
      {/* Category-coloured wash that blooms under the band on hover/focus. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-3 -z-10 h-28 bg-linear-to-b ${categoryTint[event.category]} to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100`}
      />
      {(lowSeats || soldOut) && (
        <span
          aria-hidden
          className={`sticker absolute right-3 top-6 rotate-6 transition-[rotate] duration-300 ease-spring group-hover:-rotate-3 ${
            soldOut ? "bg-ink text-paper" : "bg-sun"
          }`}
        >
          {soldOut ? "Sold out" : "Hot"}
        </span>
      )}

      <div className="flex items-start justify-between gap-3">
        <CategoryBadge category={event.category} />
        {!(lowSeats || soldOut) && (
          <span className="font-mono text-[11px] font-semibold tracking-wider text-ink-mute">
            {event.eventCode}
          </span>
        )}
      </div>

      <div className="flex-1">
        <h3 className="font-display text-xl font-extrabold leading-tight tracking-tight text-ink">
          {event.name}
        </h3>
        <p className="mt-1.5 text-sm font-medium text-ink-soft">📍 {event.venue}</p>
        <p className="mt-0.5 text-sm text-ink-mute">📅 {formatDateTime(event.startsAt)}</p>
      </div>

      <div>
        <div className="mb-2 flex items-end justify-between text-xs">
          <span className={lowSeats ? "font-bold text-ink" : "font-semibold text-ink-mute"}>
            {soldOut
              ? "No seats left"
              : lowSeats
                ? `Only ${event.seatsAvailable} left!`
                : `${event.seatsAvailable} seats available`}
          </span>
          <span className="font-display text-2xl font-extrabold leading-none text-ink">
            {formatPrice(event.price)}
          </span>
        </div>
        <SeatMeter seats={event.seatsAvailable} />
      </div>

      <button className="btn-primary w-full" disabled={!bookable} onClick={() => onBook(event)}>
        {started ? "Started" : soldOut ? "Sold out" : "Book tickets"}
        {bookable && (
          <span aria-hidden className="transition-[translate] duration-300 ease-spring group-hover:translate-x-1">
            →
          </span>
        )}
      </button>
    </TiltCard>
  );
}
