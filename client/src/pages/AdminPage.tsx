import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { api, ApiError } from "../lib/api.js";
import { CATEGORIES, type Category, type EventDto } from "../lib/types.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { hasStarted } from "../lib/events.js";
import { CategoryBadge } from "../components/CategoryBadge.js";
import { ErrorPanel } from "../components/ErrorPanel.js";
import { Modal } from "../components/Modal.js";
import { useToast } from "../components/Toasts.js";

interface FormState {
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: string;
  seatsAvailable: string;
}

const emptyForm: FormState = {
  eventCode: "",
  name: "",
  venue: "",
  category: "concert",
  startsAt: "",
  price: "",
  seatsAvailable: ""
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function EventFormModal({
  initial,
  onClose
}: {
  initial: EventDto | null;
  onClose: () => void;
}) {
  const editing = initial !== null;
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(
    editing
      ? {
          eventCode: initial.eventCode,
          name: initial.name,
          venue: initial.venue,
          category: initial.category,
          startsAt: toLocalInput(initial.startsAt),
          price: String(initial.price),
          seatsAvailable: String(initial.seatsAvailable)
        }
      : emptyForm
  );
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (payload: object) =>
      editing
        ? api.put(`/api/events/${initial.id}`, payload)
        : api.post("/api/events", payload),
    onSuccess: () => {
      toast("success", editing ? "Event updated" : "Event created");
      queryClient.invalidateQueries({ queryKey: ["events"] });
      onClose();
    },
    onError: (err) =>
      setError(err instanceof ApiError ? err.message : "Something went wrong")
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const details = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
      price: Number(form.price)
    };
    // Seats are set once at creation; afterwards bookings and "+ Seats" own them.
    save.mutate(editing ? details : { ...details, seatsAvailable: Number(form.seatsAvailable) });
  }

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <Modal title={editing ? "Edit event" : "Add event"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="f-code" className="label">
              Event code
            </label>
            <input
              id="f-code"
              className="input"
              value={form.eventCode}
              onChange={(e) => set({ eventCode: e.target.value })}
              placeholder="NEON-NIGHTS"
              required
            />
          </div>
          <div>
            <label htmlFor="f-category" className="label">
              Category
            </label>
            <select
              id="f-category"
              className="input capitalize"
              value={form.category}
              onChange={(e) => set({ category: e.target.value as Category })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="f-name" className="label">
            Name
          </label>
          <input
            id="f-name"
            className="input"
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="Neon Nights: Synthwave Live"
            required
          />
        </div>
        <div>
          <label htmlFor="f-venue" className="label">
            Venue
          </label>
          <input
            id="f-venue"
            className="input"
            value={form.venue}
            onChange={(e) => set({ venue: e.target.value })}
            placeholder="Aurora Arena, Mumbai"
            required
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label htmlFor="f-date" className="label">
              Date & time
            </label>
            <input
              id="f-date"
              type="datetime-local"
              className="input"
              value={form.startsAt}
              onChange={(e) => set({ startsAt: e.target.value })}
              required
            />
          </div>
          <div>
            <label htmlFor="f-price" className="label">
              Price (₹)
            </label>
            <input
              id="f-price"
              type="number"
              min="0"
              step="0.01"
              className="input"
              value={form.price}
              onChange={(e) => set({ price: e.target.value })}
              required
            />
          </div>
          {editing ? (
            <div>
              <span className="label" id="f-seats-label">
                Seats
              </span>
              <p
                aria-labelledby="f-seats-label"
                aria-describedby="f-seats-hint"
                className="flex h-[46px] items-center font-display text-lg font-bold text-ink"
              >
                {initial.seatsAvailable}
              </p>
            </div>
          ) : (
            <div>
              <label htmlFor="f-seats" className="label">
                Seats
              </label>
              <input
                id="f-seats"
                type="number"
                min="0"
                className="input"
                value={form.seatsAvailable}
                onChange={(e) => set({ seatsAvailable: e.target.value })}
                required
              />
            </div>
          )}
        </div>

        {editing && (
          <p id="f-seats-hint" className="-mt-1 text-xs font-medium text-ink-mute">
            Seats change through bookings. To release more, use “+ Seats” in the list.
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-xl border-2 border-ink bg-pink px-3 py-2 text-sm font-semibold text-ink">
            {error}
          </p>
        )}

        <div className="flex gap-3 pt-1">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-cta flex-1" disabled={save.isPending}>
            {save.isPending ? "Saving…" : editing ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AddSeatsModal({ event, onClose }: { event: EventDto; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [seats, setSeats] = useState("50");

  const add = useMutation({
    mutationFn: () => api.post(`/api/events/${event.id}/add-seats`, { seats: Number(seats) }),
    onSuccess: () => {
      toast("success", `Added ${seats} seats to ${event.name}`);
      queryClient.invalidateQueries({ queryKey: ["events"] });
      onClose();
    },
    onError: (err) =>
      toast("error", err instanceof ApiError ? err.message : "Could not add seats")
  });

  return (
    <Modal title="Add seats" onClose={onClose}>
      <p className="text-sm font-medium text-ink-soft">
        <span className="font-bold text-ink">{event.name}</span> currently has{" "}
        {event.seatsAvailable} seats available.
      </p>
      <label htmlFor="add-seats" className="label mt-4">
        Seats to add
      </label>
      <input
        id="add-seats"
        type="number"
        min="1"
        className="input"
        value={seats}
        onChange={(e) => setSeats(e.target.value)}
      />
      <div className="mt-5 flex gap-3">
        <button className="btn-ghost flex-1" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn-primary flex-1"
          disabled={add.isPending}
          onClick={() => add.mutate()}
        >
          {add.isPending ? "Adding…" : "Add seats"}
        </button>
      </div>
    </Modal>
  );
}

interface RowActions {
  event: EventDto;
  past: boolean;
  onSeats: (e: EventDto) => void;
  onEdit: (e: EventDto) => void;
  onDelete: (e: EventDto) => void;
}

/** The same three actions for a table row and a phone card. */
function EventActions({ event, past, onSeats, onEdit, onDelete }: RowActions) {
  return (
    <>
      {!past && (
        <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => onSeats(event)}>
          + Seats
        </button>
      )}
      <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => onEdit(event)}>
        Edit
      </button>
      <button className="btn-danger px-2.5 py-1 text-xs" onClick={() => onDelete(event)}>
        Delete
      </button>
    </>
  );
}

const SeatCount = ({ seats }: { seats: number }) => (
  <span
    className={
      seats === 0
        ? "rounded-full border-2 border-ink bg-pink px-2 py-0.5 font-bold text-ink"
        : "font-semibold text-ink-soft"
    }
  >
    {seats}
  </span>
);

export function AdminPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formFor, setFormFor] = useState<EventDto | null | "new">(null);
  const [addSeatsFor, setAddSeatsFor] = useState<EventDto | null>(null);
  const [deleting, setDeleting] = useState<EventDto | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["events", "admin"],
    // Admins manage past events too (edit or delete them), so ask for everything.
    queryFn: () => api.get<{ events: EventDto[] }>("/api/events?includePast=true")
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/events/${id}`),
    onSuccess: () => {
      toast("success", "Event deleted");
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) => {
      toast("error", err instanceof ApiError ? err.message : "Could not delete event");
      setDeleting(null);
    }
  });

  const events = data?.events ?? [];
  const actions = { onSeats: setAddSeatsFor, onEdit: setFormFor, onDelete: setDeleting };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sticker bg-sky">Backstage</p>
          <h1 className="mt-4 font-display text-[clamp(2.25rem,6vw,3.75rem)] font-extrabold leading-[0.9] tracking-[-0.04em] text-ink [font-stretch:80%]">
            Admin{" "}
            <span className="inline-block rotate-1 rounded-2xl border-2 border-ink bg-ultra px-3 text-white shadow-[5px_5px_0_0_var(--color-ink)]">
              console
            </span>
          </h1>
          <p className="mt-4 font-medium text-ink-soft">Create, update and manage events, past and upcoming.</p>
        </div>
        <button className="btn-cta" onClick={() => setFormFor("new")}>
          + Add event
        </button>
      </div>

      {isLoading ? (
        <div className="card space-y-3 p-5" aria-busy="true">
          <span className="sr-only" role="status">
            Loading events…
          </span>
          <div className="skeleton h-4 w-1/3 rounded" aria-hidden />
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton h-12 rounded-xl" aria-hidden />
          ))}
        </div>
      ) : isError ? (
        <ErrorPanel title="Couldn't load events" error={error} onRetry={() => refetch()} />
      ) : events.length === 0 ? (
        <div className="card animate-rise-in bg-sun p-14 text-center font-medium text-ink-soft">
          No events yet. Add your first one.
        </div>
      ) : (
        <>
        {/* Phones: one card per event (the table needs ~720px). */}
        <ul aria-label="Events" className="stagger space-y-3 sm:hidden">
          {events.map((event) => {
            const past = hasStarted(event);
            return (
              <li key={event.id} className={`card p-4 ${past ? "bg-paper" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-display font-bold text-ink">
                      {event.name}
                      {past && <span className="sticker bg-paper-deep px-2 py-0 text-[10px]">Past</span>}
                    </div>
                    <div className="mt-0.5 break-words text-xs text-ink-mute">
                      {event.eventCode} · {event.venue}
                    </div>
                  </div>
                  <CategoryBadge category={event.category} />
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div className="col-span-3">
                    <dt className="sr-only">When</dt>
                    <dd className="font-medium text-ink-soft">{formatDateTime(event.startsAt)}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-ink-mute">Price</dt>
                    <dd className="font-display text-sm font-bold text-ink">{formatPrice(event.price)}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-ink-mute">Seats</dt>
                    <dd className="text-sm"><SeatCount seats={event.seatsAvailable} /></dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <EventActions event={event} past={past} {...actions} />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="card animate-rise-in hidden overflow-x-auto overflow-y-hidden sm:block">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b-2 border-ink bg-paper text-left font-display text-[11px] font-extrabold uppercase tracking-wider text-ink">
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">When</th>
                <th className="px-5 py-3.5 text-right">Price</th>
                <th className="px-5 py-3.5 text-right">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="stagger">
              {events.map((event) => {
                const past = hasStarted(event);
                return (
                <tr key={event.id} className={`border-b-2 border-ink/10 transition-colors duration-150 last:border-0 hover:bg-paper/70 ${past ? "bg-ink/[0.03]" : ""}`}>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2 font-display font-bold text-ink">
                      {event.name}
                      {past && <span className="sticker bg-paper-deep px-2 py-0 text-[10px]">Past</span>}
                    </div>
                    <div className="text-xs text-ink-mute">
                      {event.eventCode} · {event.venue}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <CategoryBadge category={event.category} />
                  </td>
                  <td className="px-5 py-4 text-ink-soft">{formatDateTime(event.startsAt)}</td>
                  <td className="px-5 py-4 text-right font-display font-bold text-ink">
                    {formatPrice(event.price)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <SeatCount seats={event.seatsAvailable} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <EventActions event={event} past={past} {...actions} />
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      <AnimatePresence>
        {formFor !== null && (
          <EventFormModal
            key={formFor === "new" ? "new" : formFor.id}
            initial={formFor === "new" ? null : formFor}
            onClose={() => setFormFor(null)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {addSeatsFor && (
          <AddSeatsModal key={addSeatsFor.id} event={addSeatsFor} onClose={() => setAddSeatsFor(null)} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {deleting && (
          <Modal key={deleting.id} title="Delete this event?" onClose={() => setDeleting(null)}>
            <p className="text-sm font-medium text-ink-soft">
              <span className="font-bold text-ink">{deleting.name}</span> will be
              permanently removed, along with any cancelled bookings. Events with confirmed bookings cannot be deleted.
            </p>
            <div className="mt-5 flex gap-3">
              <button className="btn-ghost flex-1" onClick={() => setDeleting(null)}>
                Keep event
              </button>
              <button
                className="btn-danger flex-1"
                disabled={remove.isPending}
                onClick={() => remove.mutate(deleting.id)}
              >
                {remove.isPending ? "Deleting…" : "Yes, delete"}
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </main>
  );
}
