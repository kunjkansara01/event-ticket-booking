import "dotenv/config";

/** The placeholder published in .env.example: never acceptable outside dev/test. */
export const EXAMPLE_JWT_SECRET = "change-me-in-production";
const DEV_FALLBACK_JWT_SECRET = "dev-secret-do-not-use-in-prod";
const MIN_SECRET_LENGTH = 32;

type Env = Record<string, string | undefined>;

export type Mode = "development" | "test" | "production-like";

/** test under vitest; development when NODE_ENV is unset or "development"; else production-like. */
export function modeOf(env: Env): Mode {
  if (env.NODE_ENV === "test" || env.VITEST) return "test";
  if (env.NODE_ENV === undefined || env.NODE_ENV === "development") return "development";
  return "production-like";
}

function jwtSecretFor(env: Env, mode: Mode): string {
  const secret = env.JWT_SECRET;
  if (mode !== "production-like") return secret || DEV_FALLBACK_JWT_SECRET;

  const problem = !secret
    ? "is not set"
    : secret === EXAMPLE_JWT_SECRET || secret === DEV_FALLBACK_JWT_SECRET
      ? "is a published placeholder"
      : secret.length < MIN_SECRET_LENGTH
        ? `is shorter than ${MIN_SECRET_LENGTH} characters`
        : null;
  if (problem) {
    throw new Error(
      `JWT_SECRET ${problem} (NODE_ENV=${env.NODE_ENV}). Set a random secret of at least ` +
        `${MIN_SECRET_LENGTH} characters, e.g. \`node -e "console.log(crypto.randomBytes(32).toString('hex'))"\`.`
    );
  }
  return secret!;
}

/** Build the config from an environment; throws (fail fast) when it is unsafe. */
export function loadConfig(env: Env = process.env) {
  const mode = modeOf(env);
  return {
    mode,
    databaseUrl:
      mode === "test"
        ? env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/tickets_test"
        : env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/tickets",
    jwtSecret: jwtSecretFor(env, mode),
    jwtExpiresIn: "24h" as const,
    port: Number(env.PORT ?? 3000),
    /** Browser origins allowed by CORS (comma-separated CORS_ORIGINS). */
    corsOrigins: (env.CORS_ORIGINS ?? "http://localhost:5173")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    /** Failed requests allowed per IP per window on /api/auth (successes don't count). */
    authRateLimit: {
      windowMs: 15 * 60 * 1000,
      limit: Number(env.AUTH_RATE_LIMIT ?? 20)
    },
    /** Express "trust proxy" setting (e.g. 1 behind one reverse proxy); unset = off. */
    trustProxy: env.TRUST_PROXY
  };
}

export const config = loadConfig();
