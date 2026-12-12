/**
 * Adapted from React Bits — RotatingText (https://reactbits.dev/text-animations/rotating-text,
 * DavidHDev/react-bits, MIT + Commons Clause). Trimmed to the "slide" and "drop" effects, with
 * the optional highlight block kept as our sticker. Auto-rotation stops under reduced motion,
 * so the word never changes on its own for people who asked the OS for less movement.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion, type TargetAndTransition, type Transition } from "motion/react";

type Effect = "slide" | "drop";

interface Props {
  texts: string[];
  effect?: Effect;
  rotationInterval?: number;
  /** Per-character stagger in seconds. */
  staggerDuration?: number;
  className?: string;
  /** Classes for the box around the rotating word (e.g. a sticker). */
  highlightClassName?: string;
}

interface Preset {
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
  transition: Transition;
}

const PRESETS: Record<Effect, Preset> = {
  slide: {
    initial: { y: "100%", opacity: 0 },
    animate: { y: 0, opacity: 1 },
    exit: { y: "-120%", opacity: 0 },
    transition: { type: "spring", damping: 25, stiffness: 300 }
  },
  drop: {
    initial: { y: "-110%", opacity: 0, rotate: -6 },
    animate: { y: 0, opacity: 1, rotate: 0 },
    exit: { y: "110%", opacity: 0 },
    transition: { type: "spring", damping: 18, stiffness: 320, mass: 0.9 }
  }
};

const LAYOUT_SPRING: Transition = { type: "spring", damping: 30, stiffness: 340 };

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "grapheme" })
    : null;
const graphemes = (text: string) =>
  segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);

export function RotatingText({
  texts,
  effect = "drop",
  rotationInterval = 2200,
  staggerDuration = 0.025,
  className = "",
  highlightClassName = ""
}: Props) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const indexRef = useRef(0);

  const next = useCallback(() => {
    indexRef.current = (indexRef.current + 1) % Math.max(texts.length, 1);
    setIndex(indexRef.current);
  }, [texts.length]);

  useEffect(() => {
    if (reduceMotion || texts.length < 2) return;
    const id = setTimeout(next, rotationInterval);
    return () => clearTimeout(id);
  }, [next, rotationInterval, reduceMotion, texts.length, index]);

  const chars = useMemo(() => graphemes(texts[index] ?? ""), [texts, index]);
  const preset = PRESETS[effect];

  return (
    <m.span
      layout
      transition={LAYOUT_SPRING}
      className={`relative inline-flex overflow-hidden whitespace-pre align-bottom ${highlightClassName} ${className}`}
    >
      <span className="sr-only">{texts[index]}</span>
      <AnimatePresence mode="wait" initial={false}>
        <m.span key={index} className="inline-flex" aria-hidden="true">
          {chars.map((char, i) => (
            <m.span
              key={i}
              className="inline-block"
              initial={preset.initial}
              animate={preset.animate}
              exit={{ ...preset.exit, transition: { duration: 0.18, delay: i * staggerDuration * 0.5 } }}
              transition={{ ...preset.transition, delay: i * staggerDuration }}
            >
              {char === " " ? "\u00a0" : char}
            </m.span>
          ))}
        </m.span>
      </AnimatePresence>
    </m.span>
  );
}
