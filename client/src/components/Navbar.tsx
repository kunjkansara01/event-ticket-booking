import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, m } from "motion/react";
import { useAuth } from "../context/AuthContext.js";

/*
 * Active indicator: a single pill shared between links via motion's `layoutId`, the pattern
 * behind 21st.dev's "Tubelight Navbar" (@ayushmxxn), restyled as a poster sticker.
 * Scroll awareness: an IntersectionObserver watches a thin sentinel at the top of the page,
 * so there is no scroll listener at all. When the sentinel leaves the viewport, the bar's
 * backdrop fades and scales in, and the row eases smaller, all with transform/opacity.
 * Phones (below md): the links, account and Log out fold into a Menu panel, so the bar
 * never runs wider than the screen.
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

function MobileMenuLink({ to, children }: { to: string; children: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `block rounded-xl border-2 px-4 py-3 font-display font-bold ${
          isActive ? "border-ink bg-sun text-ink shadow-[2px_2px_0_0_var(--color-ink)]" : "border-transparent text-ink-soft"
        }`
      }
    >
      {children}
    </NavLink>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { sentinel, scrolled } = useScrolled();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Close the menu whenever the route changes (a link was used) or the user signs out.
  useEffect(() => setMenuOpen(false), [location.pathname, user]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      toggleRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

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
              <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
                <NavItem to="/events">Explore</NavItem>
                <NavItem to="/bookings">My Bookings</NavItem>
                {user.role === "admin" && <NavItem to="/admin">Admin</NavItem>}
              </nav>
            )}

            {user ? (
              <div className="hidden items-center gap-3 md:flex">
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

            {user && (
              <button
                ref={toggleRef}
                type="button"
                className="btn-ghost px-3 py-2 text-xs md:hidden"
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <span aria-hidden>{menuOpen ? "✕" : "☰"}</span>
                <span aria-hidden className="ml-1.5">Menu</span>
              </button>
            )}
          </div>

          <AnimatePresence>
            {user && menuOpen && (
              <m.nav
                id="mobile-menu"
                aria-label="Mobile"
                className="card relative mt-2 space-y-1 p-3 md:hidden"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.18 } }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
              >
                <MobileMenuLink to="/events">Explore</MobileMenuLink>
                <MobileMenuLink to="/bookings">My Bookings</MobileMenuLink>
                {user.role === "admin" && <MobileMenuLink to="/admin">Admin</MobileMenuLink>}
                <div className="mt-2 flex items-center justify-between gap-3 border-t-2 border-ink/10 px-1 pt-3">
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-bold text-ink">{user.name}</div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">
                      {user.role}
                    </div>
                  </div>
                  <button onClick={logout} className="btn-ghost shrink-0 px-3 py-1.5 text-xs">
                    Log out
                  </button>
                </div>
              </m.nav>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
}
