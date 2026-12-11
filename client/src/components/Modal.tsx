import { useEffect, type ReactNode } from "react";
import { usePresenceExiting } from "./Presence.js";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Scales/fades in over a blurring backdrop. When wrapped in <Presence>, it
 * also plays the reverse on close before unmounting.
 */
export function Modal({ title, onClose, children }: Props) {
  const exiting = usePresenceExiting();
  const state = exiting ? "closed" : "open";

  useEffect(() => {
    if (exiting) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, exiting]);

  return (
    <div
      data-state={state}
      className="modal-overlay fixed inset-0 z-50 grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-state={state}
        className="modal-panel card w-full max-w-md p-6 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-white">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg px-2 py-1 text-zinc-500 transition-[color,background-color,scale] duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-lime-400 active:scale-90"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
