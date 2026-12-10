import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api.js";
import type { BookingDto } from "../lib/types.js";
import { hasStarted } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { CategoryBadge } from "../components/CategoryBadge.js";
import { Modal } from "../components/Modal.js";
import { useToast } from "../components/Toasts.js";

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
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card h-28 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="card p-14 text-center">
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
        <ul className="space-y-4">
          {bookings.map((b) => {
            const cancellable = b.status === "confirmed" && !hasStarted(b.event);
            return (
              <li key={b.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                <div className="flex-1">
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
                <div className="flex items-center gap-6 sm:flex-col sm:items-end sm:gap-2">
                  <div className="text-right">
                    <div className="font-display text-lg font-extrabold text-white">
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
    </main>
  );
}
