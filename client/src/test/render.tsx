import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { ToastProvider } from "../components/Toasts.js";

/** Render a page with the providers it needs (no retries, so error states show at once). */
export function renderWithProviders(ui: ReactElement, { route = "/" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export type MockReply = { status: number; body: unknown };
/** One reply for every call, or a list answered in order (the last one repeats). */
export type MockRoutes = Record<string, MockReply | MockReply[]>;

/** Stub fetch: answers by pathname; returns the spy so tests can inspect requested URLs. */
export function mockApi(routes: MockRoutes) {
  const calls: Record<string, number> = {};
  const spy = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const path = new URL(String(input), "http://localhost").pathname;
    const route = routes[path];
    const n = (calls[path] = (calls[path] ?? 0) + 1);
    const hit = Array.isArray(route)
      ? route[Math.min(n, route.length) - 1]!
      : route ?? { status: 404, body: { error: { code: "NOT_FOUND", message: "Not found" } } };
    return new Response(JSON.stringify(hit.body), {
      status: hit.status,
      headers: { "Content-Type": "application/json" }
    });
  });
  vi.stubGlobal("fetch", spy);
  return spy;
}
