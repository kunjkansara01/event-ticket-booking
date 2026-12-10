import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api.js";
import { CATEGORIES, type Category, type EventDto } from "../lib/types.js";
import { EventCard } from "../components/EventCard.js";
import { BookingModal } from "../components/BookingModal.js";
import { useToast } from "../components/Toasts.js";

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
    <div className="card h-72 animate-pulse p-5">
      <div className="h-5 w-24 rounded-full bg-white/10" />
      <div className="mt-6 h-6 w-3/4 rounded bg-white/10" />
      <div className="mt-3 h-4 w-1/2 rounded bg-white/5" />
      <div className="mt-24 h-10 w-full rounded-xl bg-white/5" />
    </div>
  );
}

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
      <div className="mb-8">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
          What's <span className="text-lime-400">on</span>
        </h1>
        <p className="mt-2 text-zinc-400">
          Concerts, conferences, sports and theatre — book your seat before it's gone.
        </p>
      </div>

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
          className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
            filters.category === ""
              ? "border-lime-400/60 bg-lime-400/15 text-lime-300"
              : "border-white/10 text-zinc-400 hover:text-white"
          }`}
          onClick={() => set({ category: "" })}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
              filters.category === c
                ? "border-lime-400/60 bg-lime-400/15 text-lime-300"
                : "border-white/10 text-zinc-400 hover:text-white"
            }`}
            onClick={() => set({ category: filters.category === c ? "" : c })}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="card p-10 text-center text-zinc-400">
          Couldn't load events. Is the API running?
        </div>
      ) : events.length === 0 ? (
        <div className="card p-14 text-center">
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
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setSelected} />
          ))}
        </div>
      )}

      {selected && (
        <BookingModal
          event={selected}
          busy={booking.isPending}
          onClose={() => setSelected(null)}
          onConfirm={(tickets) => booking.mutate({ eventId: selected.id, tickets })}
        />
      )}
    </main>
  );
}
