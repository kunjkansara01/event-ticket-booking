/**
 * Endless ticker band. Inspired by React Bits — ScrollVelocity
 * (https://reactbits.dev/text-animations/scroll-velocity), but deliberately CSS-only: one
 * translateX keyframe on a duplicated track, with no scroll listeners at all. Pauses on hover and
 * focus; under reduced motion it stops, and the band then scrolls by hand instead.
 */
import type { ReactNode } from "react";

interface Props {
  items: ReactNode[];
  /** Seconds per full loop. */
  duration?: number;
  className?: string;
  label: string;
}

export function Marquee({ items, duration = 40, className = "", label }: Props) {
  const track = (hidden: boolean) => (
    <ul
      className="marquee-track flex shrink-0 items-center gap-8 pr-8"
      aria-hidden={hidden || undefined}
      style={{ animationDuration: `${duration}s` }}
    >
      {items.map((item, i) => (
        <li key={i} className="flex shrink-0 items-center gap-8 whitespace-nowrap">
          {item}
          <span aria-hidden className="text-tangerine">
            ✸
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={`marquee group flex overflow-hidden motion-reduce:overflow-x-auto ${className}`}
      role="region"
      aria-label={label}
    >
      {track(false)}
      {track(true)}
    </div>
  );
}
