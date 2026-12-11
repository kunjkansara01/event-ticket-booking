import { useEffect, useRef, useState } from "react";

/** True when the user has asked the OS to minimise motion. Safe outside browsers. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Animates a displayed number towards `target` (count-up/down), starting from
 * whatever is currently shown. Intermediate values are rounded to whole units;
 * the final value is exact. Jumps straight to the target under reduced motion.
 */
export function useCountUp(target: number, duration = 380): number {
  const [shown, setShown] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      current.current = target;
      setShown(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const value = t === 1 ? target : from + (target - from) * easeOutCubic(t);
      current.current = value;
      setShown(t === 1 ? target : Math.round(value));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return shown;
}
