import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode
} from "react";
import { AnimatePresence, m } from "motion/react";

interface Toast {
  id: number;
  kind: "success" | "error";
  message: string;
}

const TOAST_TTL_MS = 4000;

const ToastContext = createContext<(kind: Toast["kind"], message: string) => void>(
  () => {}
);

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((ts) => ts.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind: Toast["kind"], message: string) => {
      const id = nextId.current++;
      setToasts((ts) => [...ts, { id, kind, message }]);
      setTimeout(() => dismiss(id), TOAST_TTL_MS);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <ol className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-80 max-w-[calc(100vw-2.5rem)] flex-col gap-3">
        <AnimatePresence initial={false} mode="popLayout">
          {toasts.map((t) => {
            const ok = t.kind === "success";
            return (
              <m.li
                key={t.id}
                layout
                initial={{ opacity: 0, x: "110%", rotate: 6 }}
                animate={{ opacity: 1, x: 0, rotate: -1.5 }}
                exit={{ opacity: 0, x: "110%", rotate: 4, transition: { duration: 0.2, ease: "easeIn" } }}
                transition={{ type: "spring", stiffness: 380, damping: 26 }}
                className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl border-2 border-ink py-3 pl-4 pr-2 text-sm font-medium text-ink shadow-[4px_4px_0_0_var(--color-ink)] ${
                  ok ? "bg-mint" : "bg-pink"
                }`}
              >
                <div role="status" className="flex flex-1 items-start gap-3">
                  <span
                    aria-hidden
                    className="mt-px grid size-6 shrink-0 place-items-center rounded-full border-2 border-ink bg-white font-display text-xs font-extrabold"
                  >
                    {ok ? "✓" : "!"}
                  </span>
                  <span className="pt-0.5">{t.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                  className="-my-1 grid size-6 shrink-0 place-items-center rounded-md font-display text-xs font-bold transition-colors hover:bg-ink/10"
                >
                  ✕
                </button>
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-1 origin-left bg-ink/70 motion-reduce:hidden"
                  style={{ animation: `meter-fill ${TOAST_TTL_MS}ms linear reverse forwards` }}
                />
              </m.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </ToastContext.Provider>
  );
}
