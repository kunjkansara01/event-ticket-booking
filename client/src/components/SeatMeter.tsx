/** Thin availability meter: proportion of an assumed-full house remaining. */
export function SeatMeter({ seats }: { seats: number }) {
  // Without total capacity in the API we grade against a soft ceiling,
  // purely as a visual affordance.
  const pct = Math.max(0, Math.min(100, (seats / Math.max(seats, 100)) * 100));
  const tone =
    seats === 0 ? "bg-rose-500" : seats <= 10 ? "bg-amber-400" : "bg-lime-400";
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
