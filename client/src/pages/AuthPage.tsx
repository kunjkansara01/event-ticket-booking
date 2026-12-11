import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, m } from "motion/react";
import { useAuth } from "../context/AuthContext.js";
import { ApiError } from "../lib/api.js";
import { BlurText } from "../components/fx/BlurText.js";

const SWAP = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
} as const;

/** Decorative stickers floating around the poster panel. */
const STICKERS = [
  { text: "🎸 Concerts", cls: "bg-pink left-[8%] top-[14%] -rotate-6", delay: "0s" },
  { text: "🎤 Conferences", cls: "bg-ultra text-white right-[10%] top-[24%] rotate-3", delay: "-1.5s" },
  { text: "🏟️ Sports", cls: "bg-mint left-[14%] bottom-[22%] rotate-6", delay: "-3s" },
  { text: "🎭 Theatre", cls: "bg-violet text-white right-[14%] bottom-[12%] -rotate-3", delay: "-4.5s" }
];

function PosterPanel() {
  return (
    <section
      aria-hidden
      className="relative isolate hidden overflow-hidden rounded-[2rem] border-2 border-ink bg-ultra shadow-[8px_8px_0_0_var(--color-ink)] lg:block"
    >
      <div className="halftone absolute inset-0 -z-10 opacity-50 [--dot:rgb(255_255_255/0.25)]" />
      <div className="absolute -left-20 -top-20 -z-10 size-72 rounded-full border-2 border-ink bg-tangerine" />
      <div className="absolute -bottom-16 -right-12 -z-10 size-64 rotate-12 rounded-[3rem] border-2 border-ink bg-sun" />

      <div className="flex h-full flex-col justify-center px-12 py-16">
        <BlurText
          text="Your next night out starts here."
          className="block font-display text-[clamp(3rem,5.2vw,5.25rem)] font-extrabold leading-[0.9] tracking-[-0.04em] text-white [font-stretch:80%] [text-shadow:4px_4px_0_var(--color-ink)]"
        />
        <p className="mt-6 max-w-sm text-lg font-medium text-white/90">
          Gigs, talks, match days and opening nights — all on one wall.
        </p>
      </div>

      {STICKERS.map((s) => (
        <span
          key={s.text}
          className={`sticker absolute text-sm ${s.cls}`}
          style={{ animation: `float 6s ease-in-out ${s.delay} infinite` }}
        >
          {s.text}
        </span>
      ))}
    </section>
  );
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isLogin) await login(email, password);
      else await register(name, email, password);
      const from = (location.state as { from?: string } | null)?.from ?? "/events";
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1.15fr_1fr] lg:py-10">
      <PosterPanel />

      <div className="flex flex-col justify-center lg:px-6">
        <div className="mb-8">
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={mode} {...SWAP}>
              <p className={`sticker ${isLogin ? "bg-sun" : "bg-mint"}`}>
                {isLogin ? "Welcome back" : "New here?"}
              </p>
              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[0.95] tracking-tight text-ink sm:text-5xl">
                {isLogin ? "Sign in to tixora" : "Create your account"}
              </h1>
              <p className="mt-3 font-medium text-ink-soft">
                {isLogin
                  ? "Sign in to book tickets to what's next."
                  : "Join tixora and never miss a show."}
              </p>
            </m.div>
          </AnimatePresence>
        </div>

        <form onSubmit={onSubmit} className="card space-y-4 p-6 sm:p-7" noValidate>
          <AnimatePresence initial={false}>
            {!isLogin && (
              <m.div
                key="name"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12, transition: { duration: 0.12 } }}
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
              >
                <label htmlFor="name" className="label">
                  Full name
                </label>
                <input
                  id="name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Asha Patel"
                  autoComplete="name"
                  required
                />
              </m.div>
            )}
          </AnimatePresence>
          <div>
            <label htmlFor="email" className="label">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="label">
              Password
            </label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isLogin ? "Your password" : "At least 8 characters"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              required
            />
          </div>

          <AnimatePresence>
            {error && (
              <m.p
                key="error"
                role="alert"
                className="rounded-xl border-2 border-ink bg-pink px-3 py-2 text-sm font-semibold text-ink"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: [8, -6, 4, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {error}
              </m.p>
            )}
          </AnimatePresence>

          <button type="submit" disabled={busy} className="btn-cta w-full py-3 text-base">
            {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
            {!busy && <span aria-hidden>→</span>}
          </button>
        </form>

        <p className="mt-6 text-sm font-medium text-ink-soft">
          {isLogin ? (
            <>
              New here?{" "}
              <Link to="/register" className="font-bold text-ultra underline decoration-2 underline-offset-4 hover:decoration-tangerine">
                Create an account
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link to="/login" className="font-bold text-ultra underline decoration-2 underline-offset-4 hover:decoration-tangerine">
                Sign in
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
