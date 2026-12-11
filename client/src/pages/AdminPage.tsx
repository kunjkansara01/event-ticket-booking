import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api.js";
import { CATEGORIES, type Category, type EventDto } from "../lib/types.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { CategoryBadge } from "../components/CategoryBadge.js";
import { Modal } from "../components/Modal.js";
import { Presence } from "../components/Presence.js";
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
    save.mutate({
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
      price: Number(form.price),
      seatsAvailable: Number(form.seatsAvailable)
    });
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
                <option key={c} value={c} className="capitalize">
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
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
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
      <p className="text-sm text-zinc-300">
        <span className="font-semibold text-white">{event.name}</span> currently has{" "}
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

export function AdminPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formFor, setFormFor] = useState<EventDto | null | "new">(null);
  const [addSeatsFor, setAddSeatsFor] = useState<EventDto | null>(null);
  const [deleting, setDeleting] = useState<EventDto | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["events", "admin"],
    queryFn: () => api.get<{ events: EventDto[] }>("/api/events")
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
            Admin <span className="text-lime-400">console</span>
          </h1>
          <p className="mt-2 text-zinc-400">Create, update and manage upcoming events.</p>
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
      ) : events.length === 0 ? (
        <div className="card animate-rise-in p-14 text-center text-zinc-400">
          No upcoming events. Add your first one.
        </div>
      ) : (
        <div className="card animate-rise-in overflow-x-auto overflow-y-hidden">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-white/8 text-left text-[11px] uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">When</th>
                <th className="px-5 py-3.5 text-right">Price</th>
                <th className="px-5 py-3.5 text-right">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="stagger">
              {events.map((event) => (
                <tr key={event.id} className="border-b border-white/5 transition-colors duration-200 last:border-0 hover:bg-white/[0.03]">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-white">{event.name}</div>
                    <div className="text-xs text-zinc-500">
                      {event.eventCode} · {event.venue}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <CategoryBadge category={event.category} />
                  </td>
                  <td className="px-5 py-4 text-zinc-400">{formatDateTime(event.startsAt)}</td>
                  <td className="px-5 py-4 text-right font-medium text-white">
                    {formatPrice(event.price)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className={event.seatsAvailable === 0 ? "font-semibold text-rose-400" : "text-zinc-300"}>
                      {event.seatsAvailable}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setAddSeatsFor(event)}>
                        + Seats
                      </button>
                      <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setFormFor(event)}>
                        Edit
                      </button>
                      <button className="btn-danger px-2.5 py-1 text-xs" onClick={() => setDeleting(event)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Presence>
        {formFor !== null && (
          <EventFormModal initial={formFor === "new" ? null : formFor} onClose={() => setFormFor(null)} />
        )}
      </Presence>
      <Presence>
        {addSeatsFor && <AddSeatsModal event={addSeatsFor} onClose={() => setAddSeatsFor(null)} />}
      </Presence>
      <Presence>
        {deleting && (
          <Modal title="Delete this event?" onClose={() => setDeleting(null)}>
            <p className="text-sm text-zinc-300">
              <span className="font-semibold text-white">{deleting.name}</span> will be
              permanently removed. Events with existing bookings cannot be deleted.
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
      </Presence>
    </main>
  );
}
