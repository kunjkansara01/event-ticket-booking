/** Chunky availability meter: proportion of an assumed-full house remaining. */
export function SeatMeter({ seats }: { seats: number }) {
  // Without total capacity in the API we grade against a soft ceiling,
  // purely as a visual affordance.
  const pct = Math.max(0, Math.min(100, (seats / Math.max(seats, 100)) * 100));
  const tone = seats === 0 ? "bg-ink/20" : seats <= 10 ? "bg-tangerine" : "bg-mint";
  return (
    <div className="meter-track" aria-hidden>
      <div
        className={`meter-fill rounded-r-full border-r-2 border-ink ${tone} ${pct === 0 ? "border-r-0" : ""}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
