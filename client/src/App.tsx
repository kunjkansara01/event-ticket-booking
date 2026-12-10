import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.js";
import { ToastProvider } from "./components/Toasts.js";
import { Navbar } from "./components/Navbar.js";
import { AuthPage } from "./pages/AuthPage.js";
import { EventsPage } from "./pages/EventsPage.js";
import { MyBookingsPage } from "./pages/MyBookingsPage.js";
import { AdminPage } from "./pages/AdminPage.js";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } }
});

function Protected({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-zinc-500">Loading…</div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/events" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Navbar />
            <Routes>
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
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
