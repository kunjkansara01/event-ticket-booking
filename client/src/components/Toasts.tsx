import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode
} from "react";
import { prefersReducedMotion } from "../lib/motion.js";

interface Toast {
  id: number;
  kind: "success" | "error";
  message: string;
  /** Set when dismissed; the toast plays its slide-out before removal. */
  leaving: boolean;
}

const TOAST_TTL_MS = 4000;
const TOAST_EXIT_MS = 200;

const ToastContext = createContext<(kind: Toast["kind"], message: string) => void>(
  () => {}
);

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((ts) => ts.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(
      () => setToasts((ts) => ts.filter((t) => t.id !== id)),
      prefersReducedMotion() ? 0 : TOAST_EXIT_MS
    );
  }, []);

  const push = useCallback(
    (kind: Toast["kind"], message: string) => {
      const id = nextId.current++;
      setToasts((ts) => [...ts, { id, kind, message, leaving: false }]);
      setTimeout(() => dismiss(id), TOAST_TTL_MS);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-80 max-w-[calc(100vw-2.5rem)] flex-col gap-2">
        {toasts.map((t) => {
          const ok = t.kind === "success";
          return (
            <div
              key={t.id}
              data-state={t.leaving ? "closed" : "open"}
              className={`toast card pointer-events-auto relative flex items-start gap-3 overflow-hidden py-3 pl-4 pr-2 text-sm shadow-xl shadow-black/40 ${
                ok ? "border-lime-400/30 text-lime-100" : "border-rose-500/30 text-rose-100"
              }`}
            >
              <div role="status" className="flex flex-1 items-start gap-3">
                <span
                  aria-hidden
                  className={`mt-px grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                    ok
                      ? "bg-lime-400 text-ink-950 shadow-[0_0_12px_rgba(163,230,53,0.6)]"
                      : "bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.6)]"
                  }`}
                >
                  {ok ? "✓" : "✕"}
                </span>
                <span className="pt-px">{t.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="-my-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-xs text-zinc-500 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-lime-400"
              >
                ✕
              </button>
              <span
                aria-hidden
                className={`toast-timer absolute inset-x-0 bottom-0 h-0.5 motion-reduce:hidden ${
                  ok ? "bg-lime-400/70" : "bg-rose-400/70"
                }`}
                style={{ animationDuration: `${TOAST_TTL_MS}ms` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
