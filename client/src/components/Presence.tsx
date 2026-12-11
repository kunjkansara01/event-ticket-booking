import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { prefersReducedMotion } from "../lib/motion.js";

/** How long exit animations get before the content unmounts (matches index.css). */
export const EXIT_MS = 200;

const ExitingContext = createContext(false);

/** True while the nearest <Presence> is playing its exit animation. */
export const usePresenceExiting = () => useContext(ExitingContext);

/**
 * Wrap conditionally rendered UI (`{open && <Modal …/>}`) so that it stays
 * mounted for a short exit animation after the condition turns false.
 * Descendants read `usePresenceExiting()` to switch to their exit styles.
 */
export function Presence({ children }: { children: ReactNode }) {
  const present = Boolean(children);
  const last = useRef<ReactNode>(null);
  const wasPresent = useRef(false);
  const generation = useRef(0);
  const [, rerender] = useState(0);

  if (present) {
    // A fresh appearance gets a fresh subtree, even if an exit is still playing.
    if (!wasPresent.current) generation.current += 1;
    last.current = children;
  }
  wasPresent.current = present;

  useEffect(() => {
    if (present || last.current === null) return;
    const timer = window.setTimeout(
      () => {
        last.current = null;
        rerender((n) => n + 1);
      },
      prefersReducedMotion() ? 0 : EXIT_MS
    );
    return () => window.clearTimeout(timer);
  }, [present]);

  const content = present ? children : last.current;
  if (!content) return null;

  return (
    <ExitingContext.Provider value={!present}>
      <Fragment key={generation.current}>{content}</Fragment>
    </ExitingContext.Provider>
  );
}
