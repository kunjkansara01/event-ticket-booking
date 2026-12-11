import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.js";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-200
   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 ${
     isActive ? "text-white" : "text-zinc-400 hover:text-white"
   }`;

interface Pill {
  x: number;
  width: number;
  /** False for the first placement so the pill doesn't fly in from the left edge. */
  animate: boolean;
}

/** Tracks the active link's box so a single pill can slide between links. */
function useActivePill(navRef: RefObject<HTMLElement>, routeKey: string) {
  const [pill, setPill] = useState<Pill | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) {
      setPill(null);
      return;
    }
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const active = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      setPill((prev) =>
        active
          ? { x: active.offsetLeft, width: active.offsetWidth, animate: prev !== null }
          : null
      );
    };
    measure();
    // Re-measure when the nav reflows (resize, web fonts swapping in).
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(nav);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      alive = false;
      observer?.disconnect();
    };
  }, [navRef, routeKey]);

  return pill;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const pill = useActivePill(navRef, `${location.pathname}|${user?.id ?? ""}|${user?.role ?? ""}`);

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link
          to="/events"
          className="group font-display text-xl font-extrabold tracking-tight focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-400"
        >
          <span className="text-white">tix</span>
          <span className="text-lime-400 transition-[text-shadow] duration-300 group-hover:[text-shadow:0_0_18px_rgba(163,230,53,0.7)]">
            ora
          </span>
          <span className="ml-0.5 align-super text-[10px] text-zinc-500">●</span>
        </Link>

        {user && (
          <nav ref={navRef} className="relative flex items-center gap-1" aria-label="Main">
            {pill && (
              <span
                aria-hidden
                className="nav-pill"
                data-ready={pill.animate || undefined}
                style={{ transform: `translateX(${pill.x}px)`, width: pill.width }}
              />
            )}
            <NavLink to="/events" className={navLinkClass}>
              Explore
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
            {user.role === "admin" && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </nav>
        )}

        {user ? (
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-white">{user.name}</div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                {user.role}
              </div>
            </div>
            <div
              aria-hidden
              className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-lime-400 font-display text-sm font-bold text-ink-950 shadow-[0_0_0_2px_rgba(8,9,15,1),0_0_0_3px_rgba(163,230,53,0.35)]"
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
            <button onClick={logout} className="btn-ghost px-3 py-1.5 text-xs">
              Log out
            </button>
          </div>
        ) : (
          <Link to="/login" className="btn-primary px-3 py-1.5 text-xs">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
