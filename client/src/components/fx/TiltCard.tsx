/**
 * Adapted from React Bits — TiltedCard (https://reactbits.dev/components/tilted-card,
 * DavidHDev/react-bits, MIT + Commons Clause). Keeps its approach: a damped-spring integrator
 * stepped by requestAnimationFrame only while something is moving, writing `transform` and the
 * glare position straight to the element (no React re-renders, transform/opacity only). Dropped
 * the image/caption/flip/gyroscope features. Renders any element (we use <article>), and stays
 * flat for coarse pointers and under reduced motion.
 */
import { useEffect, useRef, type ElementType, type HTMLAttributes, type ReactNode } from "react";
import { prefersReducedMotion } from "../../lib/motion.js";

interface Props extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  /** Max tilt in degrees. */
  amplitude?: number;
  /** Scale while hovered. */
  scaleOnHover?: number;
  children: ReactNode;
}

type SpringState = Record<"rx" | "ry" | "lift" | "vrx" | "vry" | "vlift", number>;

// Critically-damped-ish spring step, sub-stepped for stability (from TiltedCard).
function step(s: SpringState, key: "rx" | "ry" | "lift", target: number, omega: number, zeta: number, dt: number) {
  const v = `v${key}` as const;
  const n = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s[v] += (omega * omega * (target - s[key]) - 2 * zeta * omega * s[v]) * h;
    s[key] += s[v] * h;
  }
  const settled = Math.abs(target - s[key]) < 0.001 && Math.abs(s[v]) < 0.01;
  if (settled) {
    s[key] = target;
    s[v] = 0;
  }
  return !settled;
}

export function TiltCard({
  as: Tag = "div",
  amplitude = 8,
  scaleOnHover = 1.02,
  className = "",
  children,
  ...rest
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    if (typeof window.matchMedia === "function" && !window.matchMedia("(pointer: fine)").matches) return;

    const s: SpringState = { rx: 0, ry: 0, lift: 0, vrx: 0, vry: 0, vlift: 0 };
    const pointer = { nx: 0, ny: 0, inside: false };
    let raf = 0;
    let last = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
      last = now;
      const tx = pointer.inside ? pointer.nx : 0;
      const ty = pointer.inside ? pointer.ny : 0;
      let busy = step(s, "rx", -ty * amplitude, 18, 0.75, dt);
      busy = step(s, "ry", tx * amplitude, 18, 0.75, dt) || busy;
      busy = step(s, "lift", pointer.inside ? 1 : 0, 18, 0.9, dt) || busy;

      const scale = 1 + (scaleOnHover - 1) * s.lift;
      el.style.transform =
        s.lift < 0.001 && Math.abs(s.rx) < 0.001 && Math.abs(s.ry) < 0.001
          ? ""
          : `perspective(900px) rotateX(${s.rx.toFixed(3)}deg) rotateY(${s.ry.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      el.style.setProperty("--tilt-gx", `${(50 + (s.ry / amplitude) * 45).toFixed(1)}%`);
      el.style.setProperty("--tilt-gy", `${(50 - (s.rx / amplitude) * 45).toFixed(1)}%`);
      el.style.setProperty("--tilt-glare", s.lift.toFixed(3));

      raf = busy ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      const r = el.getBoundingClientRect();
      pointer.inside = true;
      pointer.nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      pointer.ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      wake();
    };
    const onLeave = () => {
      pointer.inside = false;
      wake();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
      el.style.transform = "";
    };
  }, [amplitude, scaleOnHover]);

  return (
    <Tag ref={ref} className={className} {...rest}>
      {children}
      {/* Moving glare, positioned by the CSS variables above. */}
      <span aria-hidden className="tilt-glare" />
    </Tag>
  );
}
