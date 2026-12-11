import { ApiError } from "../lib/api.js";

/**
 * A load that failed, said plainly, with a way to try again. A 4xx carries the API's own
 * reason (for example a search the server rejected); anything else is an unreachable or
 * failing server, which the visitor can only retry.
 */
export function ErrorPanel({
  title,
  error,
  onRetry
}: {
  title: string;
  error: unknown;
  onRetry?: () => void;
}) {
  const reason =
    error instanceof ApiError && error.status >= 400 && error.status < 500
      ? error.message
      : "The server didn't answer. Check your connection and try again.";

  return (
    <div role="alert" className="card animate-rise-in p-10 text-center">
      <div className="text-4xl" aria-hidden>
        ⚠️
      </div>
      <h2 className="mt-3 font-display text-xl font-extrabold text-ink">{title}</h2>
      <p className="mt-1 text-sm font-medium text-ink-soft">{reason}</p>
      {onRetry && (
        <button type="button" className="btn-ghost mt-5" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
