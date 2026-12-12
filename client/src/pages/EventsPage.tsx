import { useEffect, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { api, ApiError } from "../lib/api.js";
import { CATEGORIES, type Category, type EventDto } from "../lib/types.js";
import { formatDate } from "../lib/format.js";
import { EventCard } from "../components/EventCard.js";
import { BookingModal } from "../components/BookingModal.js";
import { useToast } from "../components/Toasts.js";
import { categoryAccent, categoryInk } from "../lib/categoryTheme.js";
import { RotatingText } from "../components/fx/RotatingText.js";
import { Marquee } from "../components/fx/Marquee.js";
import { ErrorPanel } from "../components/ErrorPanel.js";

interface Filters {
  name: string;
  venue: string;
  category: Category | "";
  priceMin: string;
  priceMax: string;
  dateFrom: string;
  dateTo: string;
}

const emptyFilters: Filters = {
  name: "",
  venue: "",
  category: "",
  priceMin: "",
  priceMax: "",
  dateFrom: "",
  dateTo: ""
};

function useDebounced<T>(value: T, ms = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function buildQuery(f: Filters): string {
  const params = new URLSearchParams();
  if (f.name.trim()) params.set("name", f.name.trim());
  if (f.venue.trim()) params.set("venue", f.venue.trim());
  if (f.category) params.set("category", f.category);
  if (f.priceMin) params.set("priceMin", f.priceMin);
  if (f.priceMax) params.set("priceMax", f.priceMax);
  if (f.dateFrom) params.set("dateFrom", new Date(f.dateFrom).toISOString());
  if (f.dateTo) params.set("dateTo", new Date(`${f.dateTo}T23:59:59`).toISOString());
  return params.toString();
}

function SkeletonCard() {
  return (
    <div className="card relative h-80 overflow-hidden p-5 pt-7" aria-hidden>
      <div className="absolute inset-x-0 top-0 h-3 border-b-2 border-ink bg-ink/10" />
      <div className="flex justify-between">
        <div className="skeleton h-6 w-24 rounded-full" />
        <div className="skeleton h-4 w-14 rounded" />
      </div>
      <div className="skeleton mt-6 h-7 w-3/4 rounded-md" />
      <div className="skeleton mt-3 h-4 w-1/2 rounded" />
      <div className="skeleton mt-2 h-4 w-2/5 rounded" />
      <div className="skeleton mt-10 h-3 w-full rounded-full" />
      <div className="skeleton mt-5 h-11 w-full rounded-xl" />
    </div>
  );
}

const HERO_WORDS = ["gig", "keynote", "match", "premiere"];

/** Spinning starburst sticker (CSS only). */
function Starburst({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute grid place-items-center ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full animate-spin-slow drop-shadow-[3px_3px_0_var(--color-ink)]">
        <polygon
          fill="var(--color-sun)"
          stroke="var(--color-ink)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          points={Array.from({ length: 28 }, (_, i) => {
            const r = i % 2 ? 40 : 49;
            const a = (Math.PI * i) / 14;
            return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
          }).join(" ")}
        />
      </svg>
      <span className="relative rotate-[-12deg] text-center font-display text-sm font-extrabold uppercase leading-none text-ink">
        New
        <br />
        drops
        <br />
        weekly
      </span>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative isolate mb-6 overflow-hidden rounded-[2rem] border-2 border-ink bg-tangerine px-6 pb-12 pt-10 shadow-[8px_8px_0_0_var(--color-ink)] sm:px-10 sm:pb-16 sm:pt-14">
      {/* Static halftone + colour blocks; the only moving parts are transform-driven. */}
      <div aria-hidden className="halftone absolute inset-0 -z-10 opacity-60 [--dot:rgb(17_17_17/0.22)]" />
      <div aria-hidden className="absolute -bottom-24 -right-16 -z-10 size-80 rounded-full border-2 border-ink bg-pink" />
      <div aria-hidden className="absolute -bottom-10 right-44 -z-10 hidden size-40 rotate-12 rounded-3xl border-2 border-ink bg-ultra md:block" />
      <Starburst className="right-6 top-6 size-28 sm:right-12 sm:top-10 sm:size-36" />

      <div className="max-w-3xl">
        <p className="sticker bg-white animate-wobble">● What's on · this season</p>
        <h1 className="mt-6 font-display text-[clamp(2.75rem,8vw,6.5rem)] font-extrabold leading-[0.88] tracking-[-0.04em] text-ink [font-stretch:80%]">
          <span className="sr-only">What's on: concerts, conferences, sports and theatre.</span>
          <span aria-hidden className="block">Catch the</span>
          <span aria-hidden className="mt-2 block">
            <RotatingText
              texts={HERO_WORDS}
              effect="drop"
              highlightClassName="rounded-2xl border-2 border-ink bg-ultra px-[0.18em] pb-[0.08em] text-white shadow-[6px_6px_0_0_var(--color-ink)] -rotate-2"
            />
          </span>
        </h1>
        <p className="mt-7 max-w-md text-base font-medium text-ink sm:text-lg">
          Concerts, conferences, sports and theatre — book your seat before it's gone.
        </p>
      </div>
    </section>
  );
}

const chipStyle = (active: boolean, ink?: string) =>
  ({ "--btn-bg": active ? (ink ?? "var(--color-sun)") : "#fff" }) as CSSProperties;

export function EventsPage() {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [selected, setSelected] = useState<EventDto | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  // Free-text fields wait for a pause in typing; the rest apply at once.
  const debouncedName = useDebounced(filters.name);
  const debouncedVenue = useDebounced(filters.venue);
  const queryString = buildQuery({ ...filters, name: debouncedName, venue: debouncedVenue });
  const hasFilters = queryString.length > 0;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["events", queryString],
    queryFn: () =>
      api.get<{ events: EventDto[] }>(
        hasFilters ? `/api/events/search?${queryString}` : "/api/events"
      )
  });

  const booking = useMutation({
    mutationFn: ({ eventId, tickets }: { eventId: string; tickets: number }) =>
      api.post(`/api/events/${eventId}/book`, { tickets }),
    onSuccess: () => {
      toast("success", "Booking confirmed! See it under My Bookings.");
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: (err) => {
      toast("error", err instanceof ApiError ? err.message : "Booking failed");
      queryClient.invalidateQueries({ queryKey: ["events"] });
    }
  });

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const events = data?.events ?? [];

  // Ticker copy comes from the events already loaded above; no extra request.
  const tickerItems =
    events.length > 0
      ? events.slice(0, 12).map((e) => (
          <span key={e.id} className="font-display text-lg font-extrabold uppercase tracking-tight">
            {e.name} <span className="font-body text-sm font-semibold normal-case text-paper/70">· {formatDate(e.startsAt)}</span>
          </span>
        ))
      : ["Live music", "Big ideas", "Match days", "Opening nights"].map((t) => (
          <span key={t} className="font-display text-lg font-extrabold uppercase tracking-tight">
            {t}
          </span>
        ));

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-6">
      <Hero />

      <Marquee
        label="Upcoming events"
        items={tickerItems}
        className="-mx-1 mb-8 -rotate-1 rounded-xl border-2 border-ink bg-ink py-3 text-paper shadow-[4px_4px_0_0_var(--color-ultra)]"
      />

      {/* Search + filters: stacked on phones, paired on tablets, one row on desktop. */}
      <div className="card mb-6 grid grid-cols-2 items-end gap-4 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto_auto_6.5rem_6.5rem_auto]">
        <div className="col-span-2 sm:col-span-1 lg:col-span-1">
          <label htmlFor="search" className="label">
            Search
          </label>
          <input
            id="search"
            className="input"
            placeholder="Event name…"
            value={filters.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </div>
        <div className="col-span-2 sm:col-span-1 lg:col-span-1">
          <label htmlFor="venue" className="label">
            Venue
          </label>
          <input
            id="venue"
            className="input"
            placeholder="Any venue"
            value={filters.venue}
            onChange={(e) => set({ venue: e.target.value })}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="from" className="label">
            From
          </label>
          <input
            id="from"
            type="date"
            className="input"
            value={filters.dateFrom}
            onChange={(e) => set({ dateFrom: e.target.value })}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="to" className="label">
            To
          </label>
          <input
            id="to"
            type="date"
            className="input"
            value={filters.dateTo}
            onChange={(e) => set({ dateTo: e.target.value })}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="priceMin" className="label">
            Min price (₹)
          </label>
          <input
            id="priceMin"
            type="number"
            min="0"
            className="input"
            placeholder="0"
            value={filters.priceMin}
            onChange={(e) => set({ priceMin: e.target.value })}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="priceMax" className="label">
            Max price (₹)
          </label>
          <input
            id="priceMax"
            type="number"
            min="0"
            className="input"
            placeholder="Any"
            value={filters.priceMax}
            onChange={(e) => set({ priceMax: e.target.value })}
          />
        </div>
        {hasFilters && (
          <button className="btn-ghost col-span-2 lg:col-span-1" onClick={() => setFilters(emptyFilters)}>
            Clear
          </button>
        )}
      </div>

      {/* Category chips */}
      <div className="mb-8 flex flex-wrap gap-3" role="group" aria-label="Filter by category">
        <button
          className="chip"
          style={chipStyle(filters.category === "")}
          aria-pressed={filters.category === ""}
          onClick={() => set({ category: "" })}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={`chip ${filters.category === c && (c === "conference" || c === "theatre") ? "text-white" : ""}`}
            style={chipStyle(filters.category === c, c === "conference" ? "var(--color-ultra)" : categoryInk[c])}
            aria-pressed={filters.category === c}
            onClick={() => set({ category: filters.category === c ? "" : c })}
          >
            <span
              aria-hidden
              className={`size-3 rounded-full border-2 border-ink bg-linear-to-br ${categoryAccent[c]}`}
            />
            {c}
          </button>
        ))}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only" role="status">
            Loading events…
          </span>
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : isError ? (
        <ErrorPanel title="Couldn't load events" error={error} onRetry={() => refetch()} />
      ) : events.length === 0 ? (
        <div className="card animate-rise-in bg-sun p-14 text-center">
          <div className="text-5xl" aria-hidden>
            🎫
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">No events match</h2>
          <p className="mt-1 text-sm font-medium text-ink-soft">
            Try clearing a filter or two — new events are added all the time.
          </p>
        </div>
      ) : (
        <div className="stagger grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setSelected} />
          ))}
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <BookingModal
            key={selected.id}
            event={selected}
            busy={booking.isPending}
            onClose={() => setSelected(null)}
            onConfirm={(tickets) => booking.mutate({ eventId: selected.id, tickets })}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
