/**
 * Adapted from React Bits — CountUp (https://reactbits.dev/text-animations/count-up,
 * DavidHDev/react-bits, MIT + Commons Clause). Like the original it writes straight to
 * `textContent`, so counting never re-renders React. Changed for us: it counts from the
 * previously shown value whenever `value` changes (instead of once on scroll into view), takes
 * any formatter, jumps straight to the value under reduced motion, and swaps motion's
 * `animate()` for a ~15-line requestAnimationFrame tween (saves ~12 kB gzip).
 */
import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { useReducedMotion } from "motion/react";

interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  value: number;
  format?: (n: number) => string;
  /** Seconds. */
  duration?: number;
}

const identity = (n: number) => String(n);
// Same feel as the theme's --ease-out-quint.
const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

export function CountUp({ value, format = identity, duration = 0.45, ...rest }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const reduceMotion = useReducedMotion();
  // React renders the first value once; after that the effect owns the text node,
  // so React never writes to a node that `textContent` has replaced.
  const [initial] = useState(() => format(value));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (from === value || reduceMotion || typeof requestAnimationFrame !== "function") {
      shown.current = value;
      el.textContent = format(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    // Read the same clock as `start` rather than rAF's timestamp: in a browser they match,
    // but jsdom's rAF uses its own window clock, which would skew the tween.
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / (duration * 1000));
      shown.current = from + (value - from) * easeOutQuint(t);
      el.textContent = format(t < 1 ? Math.round(shown.current) : value);
      if (t < 1) raf = requestAnimationFrame(tick);
      else shown.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, format, duration, reduceMotion]);

  return (
    <span ref={ref} {...rest}>
      {initial}
    </span>
  );
}
