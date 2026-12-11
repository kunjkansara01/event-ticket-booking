/** Thin availability meter: proportion of an assumed-full house remaining. */
export function SeatMeter({ seats }: { seats: number }) {
  // Without total capacity in the API we grade against a soft ceiling,
  // purely as a visual affordance.
  const pct = Math.max(0, Math.min(100, (seats / Math.max(seats, 100)) * 100));
  const tone =
    seats === 0
      ? "from-rose-600 to-rose-400"
      : seats <= 10
        ? "from-amber-500 to-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.55)]"
        : "from-lime-500 to-lime-300 shadow-[0_0_10px_rgba(163,230,53,0.5)]";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]" aria-hidden>
      <div
        className={`meter-fill h-full rounded-full bg-linear-to-r ${tone}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
