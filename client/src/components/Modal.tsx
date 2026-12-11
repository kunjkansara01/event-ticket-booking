import { useEffect, type ReactNode } from "react";
import { m, useIsPresent } from "motion/react";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const SPRING = { type: "spring", stiffness: 460, damping: 28, mass: 0.9 } as const;

/**
 * Springs in like a poster slapped on a wall (scale + slight rotation), and drops away on
 * close when rendered inside <AnimatePresence>. While leaving it is `inert`, so its stale
 * buttons can't be focused or activated during the exit.
 */
export function Modal({ title, onClose, children }: Props) {
  const present = useIsPresent();

  useEffect(() => {
    if (!present) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, present]);

  return (
    <m.div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-[3px]"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.2 } }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      {...(!present && { inert: "" })}
    >
      <m.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card relative w-full max-w-md p-6 shadow-[8px_8px_0_0_var(--color-ink)]"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.86, y: 40, rotate: -3 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotate: 0, transition: SPRING }}
        exit={{ opacity: 0, scale: 0.92, y: 24, rotate: 2, transition: { duration: 0.18, ease: "easeIn" } }}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-white font-display text-sm font-bold transition-[rotate,background-color] duration-200 hover:rotate-90 hover:bg-sun"
          >
            ✕
          </button>
        </div>
        {children}
      </m.div>
    </m.div>
  );
}
