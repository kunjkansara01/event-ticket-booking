import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.js";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
  }`;

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/events" className="font-display text-xl font-extrabold tracking-tight">
          <span className="text-white">tix</span>
          <span className="text-lime-400">ora</span>
          <span className="ml-0.5 align-super text-[10px] text-zinc-500">●</span>
        </Link>

        {user && (
          <nav className="flex items-center gap-1" aria-label="Main">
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
              className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-lime-400 font-display text-sm font-bold text-ink-950"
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
