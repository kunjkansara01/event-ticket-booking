import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api.js";
import { CATEGORIES, type Category, type EventDto } from "../lib/types.js";
import { EventCard } from "../components/EventCard.js";
import { BookingModal } from "../components/BookingModal.js";
import { Presence } from "../components/Presence.js";
import { useToast } from "../components/Toasts.js";
import { categoryAccent } from "../lib/categoryTheme.js";

interface Filters {
  name: string;
  category: Category | "";
  priceMax: string;
  dateFrom: string;
  dateTo: string;
}

const emptyFilters: Filters = { name: "", category: "", priceMax: "", dateFrom: "", dateTo: "" };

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
  if (f.category) params.set("category", f.category);
  if (f.priceMax) params.set("priceMax", f.priceMax);
  if (f.dateFrom) params.set("dateFrom", new Date(f.dateFrom).toISOString());
  if (f.dateTo) params.set("dateTo", new Date(`${f.dateTo}T23:59:59`).toISOString());
  return params.toString();
}

function SkeletonCard() {
  return (
    <div className="card relative h-72 overflow-hidden p-5" aria-hidden>
      <div className="absolute inset-x-0 top-0 h-[3px] bg-white/[0.06]" />
      <div className="flex justify-between">
        <div className="skeleton h-5 w-24 rounded-full" />
        <div className="skeleton h-4 w-14 rounded" />
      </div>
      <div className="skeleton mt-6 h-6 w-3/4 rounded-md" />
      <div className="skeleton mt-3 h-4 w-1/2 rounded" />
      <div className="skeleton mt-2 h-4 w-2/5 rounded" />
      <div className="skeleton mt-10 h-1.5 w-full rounded-full" />
      <div className="skeleton mt-5 h-10 w-full rounded-xl" />
    </div>
  );
}

/** Decorative floating tickets for the hero (large screens only). */
function HeroTickets() {
  const tickets = [
    { category: "concert", seat: "Row F · Seat 12", pos: "right-0 top-0 rotate-[7deg]", delay: "0s" },
    { category: "theatre", seat: "Stalls · B7", pos: "left-0 top-20 -rotate-[8deg]", delay: "-2.4s" },
    { category: "sports", seat: "Block C · 214", pos: "right-10 top-40 rotate-[2deg]", delay: "-4.8s" }
  ] as const;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute right-8 top-1/2 hidden h-64 w-[22rem] -translate-y-1/2 lg:block"
    >
      {tickets.map((t) => (
        <div
          key={t.category}
          className={`absolute animate-float ${t.pos}`}
          style={{ animationDelay: t.delay }}
        >
          <div className="ticket-notch-x relative flex h-24 w-60 overflow-hidden rounded-2xl border border-white/10 bg-ink-800/90 shadow-2xl shadow-black/50 backdrop-blur-md [--notch:9px] [--stub-w:4rem]">
            <span
              className={`absolute inset-x-0 top-0 h-[3px] bg-linear-to-r ${categoryAccent[t.category]}`}
            />
            <div className="flex flex-1 flex-col justify-center px-4">
              <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-zinc-500">
                Admit one
              </span>
              <span className="mt-1 font-display text-base font-bold capitalize text-white">
                {t.category}
              </span>
              <span className="text-xs text-zinc-400">{t.seat}</span>
            </div>
            <div className="grid w-16 place-items-center border-l border-dashed border-white/15">
              <span className="barcode-v h-14 w-7 opacity-50" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const chipClass = (active: boolean) =>
  `inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium capitalize
   transition-[color,background-color,border-color,box-shadow,scale] duration-200 active:scale-95
   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 ${
     active
       ? "border-lime-400/60 bg-lime-400/15 text-lime-300 shadow-[0_0_20px_-6px_rgba(163,230,53,0.55)]"
       : "border-white/10 text-zinc-400 hover:border-white/20 hover:bg-white/[0.04] hover:text-white"
   }`;

export function EventsPage() {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [selected, setSelected] = useState<EventDto | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const debouncedName = useDebounced(filters.name);
  const queryString = buildQuery({ ...filters, name: debouncedName });
  const hasFilters = queryString.length > 0;

  const { data, isLoading, isError } = useQuery({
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <section className="relative isolate mb-8 overflow-hidden rounded-3xl border border-white/8 bg-ink-900/40 px-6 py-12 sm:px-10 sm:py-16">
        {/* Animated backdrop: faint grid + slow-drifting colour glows (CSS only). */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="hero-grid absolute inset-0" />
          <div className="absolute -left-32 -top-48 size-[36rem] rounded-full bg-[radial-gradient(closest-side,rgba(163,230,53,0.2),transparent)] will-change-transform animate-drift-a" />
          <div className="absolute -right-40 -top-32 size-[32rem] rounded-full bg-[radial-gradient(closest-side,rgba(139,92,246,0.26),transparent)] will-change-transform animate-drift-b" />
          <div className="absolute -bottom-56 left-1/3 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(217,70,239,0.14),transparent)] will-change-transform animate-drift-c" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-lime-400/30 to-transparent" />
        </div>

        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-300 backdrop-blur-sm">
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inset-0 rounded-full bg-lime-400 animate-ping-soft" />
              <span className="relative size-2 rounded-full bg-lime-400" />
            </span>
            Live marketplace · seats moving fast
          </p>
          <h1 className="mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-white sm:text-7xl">
            What's <span className="text-shine">on</span>
          </h1>
          <p className="mt-4 max-w-md text-base text-zinc-400 sm:text-lg">
            Concerts, conferences, sports and theatre — book your seat before it's gone.
          </p>
        </div>

        <HeroTickets />
      </section>

      {/* Search + filters */}
      <div className="card mb-8 flex flex-col gap-4 p-4 lg:flex-row lg:items-end">
        <div className="flex-1">
          <label htmlFor="search" className="label">
            Search
          </label>
          <input
            id="search"
            className="input"
            placeholder="Search by event or venue…"
            value={filters.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </div>
        <div>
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
        <div>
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
        <div>
          <label htmlFor="priceMax" className="label">
            Max price (₹)
          </label>
          <input
            id="priceMax"
            type="number"
            min="0"
            className="input w-32"
            placeholder="Any"
            value={filters.priceMax}
            onChange={(e) => set({ priceMax: e.target.value })}
          />
        </div>
        {hasFilters && (
          <button className="btn-ghost" onClick={() => setFilters(emptyFilters)}>
            Clear
          </button>
        )}
      </div>

      {/* Category chips */}
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        <button
          className={chipClass(filters.category === "")}
          aria-pressed={filters.category === ""}
          onClick={() => set({ category: "" })}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={chipClass(filters.category === c)}
            aria-pressed={filters.category === c}
            onClick={() => set({ category: filters.category === c ? "" : c })}
          >
            <span
              aria-hidden
              className={`size-2 rounded-full bg-linear-to-br ${categoryAccent[c]}`}
            />
            {c}
          </button>
        ))}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only" role="status">
            Loading events…
          </span>
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="card animate-rise-in p-10 text-center text-zinc-400">
          Couldn't load events. Is the API running?
        </div>
      ) : events.length === 0 ? (
        <div className="card animate-rise-in p-14 text-center">
          <div className="text-4xl" aria-hidden>
            🎫
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-white">
            No events match
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Try clearing a filter or two — new events are added all the time.
          </p>
        </div>
      ) : (
        <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setSelected} />
          ))}
        </div>
      )}

      <Presence>
        {selected && (
          <BookingModal
            event={selected}
            busy={booking.isPending}
            onClose={() => setSelected(null)}
            onConfirm={(tickets) => booking.mutate({ eventId: selected.id, tickets })}
          />
        )}
      </Presence>
    </main>
  );
}
