import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, LazyMotion, MotionConfig, m } from "motion/react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.js";
import { ToastProvider } from "./components/Toasts.js";
import { Navbar } from "./components/Navbar.js";
import { AuthPage } from "./pages/AuthPage.js";
import { EventsPage } from "./pages/EventsPage.js";
import { MyBookingsPage } from "./pages/MyBookingsPage.js";
import { AdminPage } from "./pages/AdminPage.js";
import { canView, redirectFor, type Access } from "./lib/routes.js";

const loadMotionFeatures = () => import("./lib/motionFeatures.js").then((mod) => mod.default);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } }
});

/**
 * The only place that redirects. It lives outside <AnimatePresence>: a page that is
 * animating out keeps re-rendering, and a <Navigate> inside it re-fired on every render
 * ("Maximum update depth exceeded" on logout or a stale token).
 */
function RouteGuard() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const target = redirectFor(location.pathname, user, loading);
  const to = target?.to;
  const from = target?.state?.from;

  useEffect(() => {
    if (to) navigate(to, { replace: true, state: from ? { from } : undefined });
  }, [to, from, navigate]);
  return null;
}

/** Renders a page only when it may be shown; never navigates (RouteGuard does that). */
function Protected({ children, access }: { children: ReactNode; access: Access }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center font-display font-bold text-ink-mute" role="status">
        Loading…
      </div>
    );
  }
  return canView(access, user) ? <>{children}</> : null;
}

/** Login and register share a key so switching between them keeps the form mounted. */
const routeKey = (path: string) => (path === "/login" || path === "/register" ? "auth" : path);

/**
 * Page transitions: the outgoing page drops away, then the incoming one rises in
 * (transform + opacity only; motion leaves `transform: none` afterwards, so fixed
 * modals inside a page are unaffected).
 */
function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={routeKey(location.pathname)}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
        exit={{ opacity: 0, y: -10, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
      >
      <Routes location={location}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route
          path="/events"
          element={
            <Protected access="user">
              <EventsPage />
            </Protected>
          }
        />
        <Route
          path="/bookings"
          element={
            <Protected access="user">
              <MyBookingsPage />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected access="admin">
              <AdminPage />
            </Protected>
          }
        />
        <Route path="*" element={null} />
      </Routes>
      </m.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Every motion animation honours prefers-reduced-motion. LazyMotion + `m`
          components keep motion's feature code out of the core bundle path. */}
      <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <RouteGuard />
            <Navbar />
            <AnimatedRoutes />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
      </MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  );
}
