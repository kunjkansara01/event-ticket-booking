import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { m } from "motion/react";
import { useAuth } from "../context/AuthContext.js";

/*
 * Active indicator: a single pill shared between links via motion's `layoutId`, the pattern
 * behind 21st.dev's "Tubelight Navbar" (@ayushmxxn), restyled as a poster sticker.
 * Scroll awareness: an IntersectionObserver watches a 1px sentinel at the top of the page,
 * so there is no scroll listener at all. When the sentinel leaves the viewport, the bar's
 * backdrop fades and scales in, and the row eases smaller, all with transform/opacity.
 */

const PILL_SPRING = { type: "spring", stiffness: 420, damping: 32 } as const;

function useScrolled() {
  const sentinel = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { sentinel, scrolled };
}

function NavItem({ to, children }: { to: string; children: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative isolate rounded-full px-3.5 py-1.5 font-display text-sm font-bold transition-colors duration-200 ${
          isActive ? "text-ink" : "text-ink-soft hover:text-ink"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <m.span
              layoutId="nav-active-pill"
              transition={PILL_SPRING}
              aria-hidden
              className="absolute inset-0 -z-10 rounded-full border-2 border-ink bg-sun shadow-[2px_2px_0_0_var(--color-ink)]"
            >
              {/* the "tube light": a short bar that rides along above the pill */}
              <span className="absolute -top-[7px] left-1/2 h-1 w-6 -translate-x-1/2 rounded-full border border-ink bg-tangerine" />
            </m.span>
          )}
          {children}
        </>
      )}
    </NavLink>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { sentinel, scrolled } = useScrolled();

  return (
    <>
      <div ref={sentinel} aria-hidden className="pointer-events-none absolute left-0 top-0 h-2 w-px" />
      <header
        data-scrolled={scrolled || undefined}
        className="group/nav sticky top-0 z-40 px-3 pt-2 sm:px-4"
      >
        <div className="relative mx-auto max-w-6xl">
          {/* Backdrop: invisible at the top, a floating poster strip once scrolled. */}
          <div
            aria-hidden
            className="absolute inset-0 rounded-2xl border-2 border-ink bg-white/85 opacity-0 shadow-[4px_4px_0_0_var(--color-ink)] backdrop-blur-md transition-[opacity,scale] duration-300 ease-out-quint scale-x-[1.015] scale-y-110 group-data-[scrolled]/nav:scale-100 group-data-[scrolled]/nav:opacity-100"
          />
          <div className="relative flex h-16 origin-center items-center justify-between gap-3 px-3 transition-[scale] duration-300 ease-out-quint group-data-[scrolled]/nav:scale-[0.97]">
            <Link
              to="/events"
              aria-label="tixora home"
              className="group/logo flex items-center gap-2 rounded-lg font-display text-2xl font-extrabold tracking-tighter"
            >
              <span
                aria-hidden
                className="grid size-9 place-items-center rounded-xl border-2 border-ink bg-tangerine text-base shadow-[2px_2px_0_0_var(--color-ink)] transition-[rotate] duration-300 ease-spring group-hover/logo:-rotate-12"
              >
                ✸
              </span>
              <span aria-hidden>
                tix<span className="text-ultra">ora</span>
              </span>
            </Link>

            {user && (
              <nav className="flex items-center gap-1" aria-label="Main">
                <NavItem to="/events">Explore</NavItem>
                <NavItem to="/bookings">My Bookings</NavItem>
                {user.role === "admin" && <NavItem to="/admin">Admin</NavItem>}
              </nav>
            )}

            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden text-right sm:block">
                  <div className="font-display text-sm font-bold text-ink">{user.name}</div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">
                    {user.role}
                  </div>
                </div>
                <div
                  aria-hidden
                  className="grid size-9 place-items-center rounded-full border-2 border-ink bg-pink font-display text-sm font-extrabold text-ink"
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
        </div>
      </header>
    </>
  );
}
