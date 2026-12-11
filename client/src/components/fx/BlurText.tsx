/**
 * Adapted from React Bits — BlurText (https://reactbits.dev/text-animations/blur-text,
 * DavidHDev/react-bits, MIT + Commons Clause). Keeps its word-by-word stagger and the
 * three-step keyframes (overshoot, then settle). Changed for us: the `filter: blur()` steps are
 * gone (we animate transform + opacity only, for 60fps), it plays on mount rather than on scroll
 * into view, and it adds a slight per-word tilt that suits the poster style.
 */
import { m } from "motion/react";

interface Props {
  text: string;
  /** Delay between words, in seconds. */
  stagger?: number;
  /** Start offset in px; words rise from below. */
  distance?: number;
  className?: string;
  wordClassName?: string;
}

export function BlurText({ text, stagger = 0.08, distance = 36, className = "", wordClassName = "" }: Props) {
  const words = text.split(" ");
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, i) => (
          <m.span
            key={`${word}-${i}`}
            className={`inline-block will-change-transform ${wordClassName}`}
            initial={{ opacity: 0, y: distance, rotate: i % 2 ? 4 : -4 }}
            animate={{
              opacity: [0, 0.6, 1],
              y: [distance, -distance / 8, 0],
              rotate: [i % 2 ? 4 : -4, i % 2 ? -1 : 1, 0]
            }}
            transition={{ duration: 0.7, times: [0, 0.55, 1], ease: [0.22, 1, 0.36, 1], delay: i * stagger }}
          >
            {word}
            {i < words.length - 1 && " "}
          </m.span>
        ))}
      </span>
    </span>
  );
}
