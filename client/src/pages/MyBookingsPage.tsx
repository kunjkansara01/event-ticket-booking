import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api.js";
import type { BookingDto } from "../lib/types.js";
import { hasStarted } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { CategoryAccent, CategoryBadge } from "../components/CategoryBadge.js";
import { Modal } from "../components/Modal.js";
import { Presence } from "../components/Presence.js";
import { useToast } from "../components/Toasts.js";

/*
 * Ticket geometry. The stub is a fixed-size strip (bottom on phones, right
 * column from `sm`), so the mask notches in index.css line up exactly with
 * the dashed perforation between the two halves.
 */
const TICKET_VARS = "[--stub-h:5.25rem] [--stub-w:11rem]";

function StatusBadge({ status }: { status: BookingDto["status"] }) {
  return status === "confirmed" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-400/30 bg-lime-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-lime-300">
      <span className="h-1.5 w-1.5 rounded-full bg-lime-400" aria-hidden /> Confirmed
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-500/30 bg-zinc-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-400">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" aria-hidden /> Cancelled
    </span>
  );
}

export function MyBookingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<BookingDto | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["bookings"],
    queryFn: () => api.get<{ bookings: BookingDto[] }>("/api/bookings/me")
  });

  const cancel = useMutation({
    mutationFn: (bookingId: string) => api.post(`/api/bookings/${bookingId}/cancel`),
    onSuccess: () => {
      toast("success", "Booking cancelled — your seats are back in the pool.");
      setConfirming(null);
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) => {
      toast("error", err instanceof ApiError ? err.message : "Cancellation failed");
      setConfirming(null);
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
    }
  });

  const bookings = data?.bookings ?? [];

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
        My <span className="text-lime-400">bookings</span>
      </h1>
      <p className="mt-2 mb-8 text-zinc-400">
        Every ticket you've booked — cancel any time before the event starts.
      </p>

      {isLoading ? (
        <div className="space-y-4" aria-busy="true">
          <span className="sr-only" role="status">
            Loading your bookings…
          </span>
          {Array.from({ length: 3 }, (_, i) => (
            <div
              key={i}
              aria-hidden
              className={`card ticket-notch-y sm:ticket-notch-x flex flex-col sm:flex-row ${TICKET_VARS}`}
            >
              <div className="flex-1 space-y-3 p-5">
                <div className="flex gap-2">
                  <div className="skeleton h-5 w-24 rounded-full" />
                  <div className="skeleton h-5 w-20 rounded-full" />
                </div>
                <div className="skeleton h-5 w-2/3 rounded-md" />
                <div className="skeleton h-4 w-1/2 rounded" />
              </div>
              <div className="flex h-(--stub-h) items-center justify-between border-t border-dashed border-white/10 px-5 sm:h-auto sm:w-(--stub-w) sm:flex-col sm:items-end sm:justify-center sm:gap-2 sm:border-t-0 sm:border-l">
                <div className="skeleton h-6 w-20 rounded-md" />
                <div className="skeleton h-4 w-14 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="card animate-rise-in p-14 text-center">
          <div className="text-4xl" aria-hidden>
            🎟️
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-white">
            No bookings yet
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Head to Explore and grab a seat at something great.
          </p>
        </div>
      ) : (
        <ul className="stagger space-y-4">
          {bookings.map((b) => {
            const cancellable = b.status === "confirmed" && !hasStarted(b.event);
            const cancelled = b.status === "cancelled";
            return (
              <li
                key={b.id}
                className={`card card-lift ticket-notch-y sm:ticket-notch-x relative flex flex-col overflow-hidden sm:flex-row ${TICKET_VARS} ${
                  cancelled ? "opacity-70" : ""
                }`}
              >
                <CategoryAccent
                  category={b.event.category}
                  className={cancelled ? "opacity-30 grayscale" : ""}
                />
                <div className="flex-1 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={b.event.category} />
                    <StatusBadge status={b.status} />
                  </div>
                  <h3 className="mt-2 font-display font-bold text-white">{b.event.name}</h3>
                  <p className="text-sm text-zinc-400">
                    {b.event.venue} · {formatDateTime(b.event.startsAt)}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Booked {formatDateTime(b.bookedAt)}
                  </p>
                </div>
                {/* Tear-off stub, separated by a dashed perforation. */}
                <div className="flex h-(--stub-h) items-center justify-between gap-4 border-t border-dashed border-white/15 bg-white/[0.015] px-5 sm:h-auto sm:w-(--stub-w) sm:flex-col sm:items-end sm:justify-center sm:gap-2 sm:border-t-0 sm:border-l sm:py-5">
                  <span aria-hidden className="barcode hidden h-6 w-full opacity-40 sm:block" />
                  <div className="text-left sm:text-right">
                    <div
                      className={`font-display text-lg font-extrabold ${
                        cancelled ? "text-zinc-500 line-through decoration-zinc-600" : "text-white"
                      }`}
                    >
                      {formatPrice(b.totalPrice)}
                    </div>
                    <div className="text-xs text-zinc-500">
                      {b.tickets} ticket{b.tickets > 1 ? "s" : ""}
                    </div>
                  </div>
                  {cancellable && (
                    <button className="btn-danger px-3 py-1.5 text-xs" onClick={() => setConfirming(b)}>
                      Cancel booking
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Presence>
        {confirming && (
          <Modal title="Cancel this booking?" onClose={() => setConfirming(null)}>
            <p className="text-sm text-zinc-300">
              {confirming.tickets} ticket{confirming.tickets > 1 ? "s" : ""} for{" "}
              <span className="font-semibold text-white">{confirming.event.name}</span> will
              be released back to the seat pool. This can't be undone.
            </p>
            <div className="mt-5 flex gap-3">
              <button className="btn-ghost flex-1" onClick={() => setConfirming(null)}>
                Keep booking
              </button>
              <button
                className="btn-danger flex-1"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate(confirming.id)}
              >
                {cancel.isPending ? "Cancelling…" : "Yes, cancel"}
              </button>
            </div>
          </Modal>
        )}
      </Presence>
    </main>
  );
}
