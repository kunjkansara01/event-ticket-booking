import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { api, ApiError } from "../lib/api.js";
import type { BookingDto } from "../lib/types.js";
import { hasStarted } from "../lib/events.js";
import { formatDateTime, formatPrice } from "../lib/format.js";
import { CategoryAccent, CategoryBadge } from "../components/CategoryBadge.js";
import { Modal } from "../components/Modal.js";
import { useToast } from "../components/Toasts.js";
import { ErrorPanel } from "../components/ErrorPanel.js";

/*
 * Ticket geometry. The stub is a fixed-size strip (bottom on phones, right
 * column from `sm`), so the mask notches in index.css line up exactly with
 * the dashed perforation between the two halves. The wrapper's drop-shadow
 * filters (`ticket-outline`) trace the ink outline + hard shadow around the
 * cut shape, notches included.
 */
const TICKET_VARS = "[--stub-h:5.5rem] [--stub-w:11rem] [--notch:13px]";

const BADGE_SWAP = {
  initial: { opacity: 0, y: -8, scale: 0.8 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 8, scale: 0.8 },
  transition: { type: "spring", stiffness: 500, damping: 30 }
} as const;

function StatusBadge({ status }: { status: BookingDto["status"] }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {status === "confirmed" ? (
        <m.span
          key="confirmed"
          {...BADGE_SWAP}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-mint px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wide text-ink"
        >
          <span className="size-1.5 rounded-full bg-ink" aria-hidden /> Confirmed
        </m.span>
      ) : (
        <m.span
          key="cancelled"
          {...BADGE_SWAP}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wide text-ink-mute"
        >
          <span className="size-1.5 rounded-full bg-ink-mute" aria-hidden /> Cancelled
        </m.span>
      )}
    </AnimatePresence>
  );
}

/** Rubber "VOID" stamp that thumps onto a ticket when it is cancelled. */
function VoidStamp({ show }: { show: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.span
          aria-hidden
          className="pointer-events-none absolute right-[calc(var(--stub-w)+1.25rem)] top-1/2 hidden -translate-y-1/2 rounded-lg border-4 border-pink px-3 py-0.5 font-display text-3xl font-extrabold uppercase tracking-widest text-pink sm:block"
          initial={{ opacity: 0, scale: 1.8, rotate: -24 }}
          animate={{ opacity: 0.9, scale: 1, rotate: -12 }}
          exit={{ opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 22 }}
        >
          Void
        </m.span>
      )}
    </AnimatePresence>
  );
}

function TicketSkeleton() {
  return (
    <div aria-hidden className={`ticket-outline ${TICKET_VARS}`}>
      <div className="ticket-notch-y sm:ticket-notch-x flex flex-col rounded-2xl bg-white sm:flex-row">
        <div className="flex-1 space-y-3 p-5 pt-7">
          <div className="flex gap-2">
            <div className="skeleton h-6 w-24 rounded-full" />
            <div className="skeleton h-6 w-20 rounded-full" />
          </div>
          <div className="skeleton h-6 w-2/3 rounded-md" />
          <div className="skeleton h-4 w-1/2 rounded" />
        </div>
        <div className="flex h-(--stub-h) items-center justify-between border-t-2 border-dashed border-ink/30 bg-paper px-5 sm:h-auto sm:w-(--stub-w) sm:flex-col sm:items-end sm:justify-center sm:gap-2 sm:border-t-0 sm:border-l-2">
          <div className="skeleton h-7 w-20 rounded-md" />
          <div className="skeleton h-4 w-14 rounded" />
        </div>
      </div>
    </div>
  );
}

export function MyBookingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<BookingDto | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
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
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-8">
      <header className="mb-10">
        <p className="sticker bg-pink animate-wobble">Your stubs</p>
        <h1 className="mt-4 font-display text-[clamp(2.5rem,7vw,4.5rem)] font-extrabold leading-[0.9] tracking-[-0.04em] text-ink [font-stretch:80%]">
          My{" "}
          <span className="inline-block -rotate-2 rounded-2xl border-2 border-ink bg-sun px-3 shadow-[5px_5px_0_0_var(--color-ink)]">
            bookings
          </span>
        </h1>
        <p className="mt-4 font-medium text-ink-soft">
          Every ticket you've booked — cancel any time before the event starts.
        </p>
      </header>

      {isLoading ? (
        <div className="space-y-6" aria-busy="true">
          <span className="sr-only" role="status">
            Loading your bookings…
          </span>
          {Array.from({ length: 3 }, (_, i) => (
            <TicketSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <ErrorPanel title="Couldn't load your bookings" error={error} onRetry={() => refetch()} />
      ) : bookings.length === 0 ? (
        <div className="card animate-rise-in bg-sun p-14 text-center">
          <div className="text-5xl" aria-hidden>
            🎟️
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">No bookings yet</h2>
          <p className="mt-1 text-sm font-medium text-ink-soft">
            Head to Explore and grab a seat at something great.
          </p>
        </div>
      ) : (
        <ul className="stagger space-y-6">
          {bookings.map((b, i) => {
            const cancellable = b.status === "confirmed" && !hasStarted(b.event);
            const cancelled = b.status === "cancelled";
            return (
              <li
                key={b.id}
                className={`ticket-outline group transition-[translate,rotate] duration-300 ease-spring hover:-translate-y-1 has-[:focus-visible]:-translate-y-1 ${
                  i % 2 ? "hover:rotate-[0.6deg]" : "hover:-rotate-[0.6deg]"
                } ${TICKET_VARS}`}
              >
                <div
                  className={`ticket-notch-y sm:ticket-notch-x relative flex flex-col overflow-hidden rounded-2xl transition-colors duration-500 sm:flex-row ${
                    cancelled ? "bg-[#f1ece2]" : "bg-white"
                  }`}
                >
                  <CategoryAccent
                    category={b.event.category}
                    className={`transition-opacity duration-500 ${cancelled ? "opacity-35 grayscale" : ""}`}
                  />
                  <div className="relative flex-1 p-5 pt-7">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryBadge category={b.event.category} />
                      <StatusBadge status={b.status} />
                    </div>
                    <h3
                      className={`mt-2.5 font-display text-xl font-extrabold leading-tight tracking-tight transition-colors duration-500 ${
                        cancelled ? "text-ink-mute" : "text-ink"
                      }`}
                    >
                      {b.event.name}
                    </h3>
                    <p className="text-sm font-medium text-ink-soft">
                      {b.event.venue} · {formatDateTime(b.event.startsAt)}
                    </p>
                    <p className="mt-1 text-xs text-ink-mute">Booked {formatDateTime(b.bookedAt)}</p>
                  </div>
                  <VoidStamp show={cancelled} />

                  {/* Tear-off stub, separated by a dashed perforation. */}
                  <div
                    className={`flex h-(--stub-h) items-center justify-between gap-4 border-t-2 border-dashed border-ink/40 px-5 transition-colors duration-500 sm:h-auto sm:w-(--stub-w) sm:flex-col sm:items-end sm:justify-center sm:gap-2 sm:border-t-0 sm:border-l-2 sm:py-5 ${
                      cancelled ? "bg-ink/5" : "bg-sun"
                    }`}
                  >
                    <span aria-hidden className="barcode hidden h-7 w-full opacity-80 sm:block" />
                    <div className="text-left sm:text-right">
                      <div
                        className={`font-display text-2xl font-extrabold leading-none ${
                          cancelled ? "text-ink-mute line-through decoration-pink decoration-2" : "text-ink"
                        }`}
                      >
                        {formatPrice(b.totalPrice)}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-ink-soft">
                        {b.tickets} ticket{b.tickets > 1 ? "s" : ""}
                      </div>
                    </div>
                    {cancellable && (
                      <button className="btn-danger px-3 py-1.5 text-xs" onClick={() => setConfirming(b)}>
                        Cancel booking
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AnimatePresence>
        {confirming && (
          <Modal key={confirming.id} title="Cancel this booking?" onClose={() => setConfirming(null)}>
            <p className="text-sm font-medium text-ink-soft">
              {confirming.tickets} ticket{confirming.tickets > 1 ? "s" : ""} for{" "}
              <span className="font-bold text-ink">{confirming.event.name}</span> will be released
              back to the seat pool. This can't be undone.
            </p>
            <div className="mt-6 flex gap-3">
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
      </AnimatePresence>
    </main>
  );
}
