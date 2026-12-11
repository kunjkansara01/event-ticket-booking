import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, LazyMotion, MotionConfig, m } from "motion/react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.js";
import { ToastProvider } from "./components/Toasts.js";
import { Navbar } from "./components/Navbar.js";
import { AuthPage } from "./pages/AuthPage.js";
import { EventsPage } from "./pages/EventsPage.js";
import { MyBookingsPage } from "./pages/MyBookingsPage.js";
import { AdminPage } from "./pages/AdminPage.js";

const loadMotionFeatures = () => import("./lib/motionFeatures.js").then((mod) => mod.default);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } }
});

function Protected({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center font-display font-bold text-ink-mute" role="status">
        Loading…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/events" replace />;
  return <>{children}</>;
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
            <Protected>
              <EventsPage />
            </Protected>
          }
        />
        <Route
          path="/bookings"
          element={
            <Protected>
              <MyBookingsPage />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected adminOnly>
              <AdminPage />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/events" replace />} />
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
