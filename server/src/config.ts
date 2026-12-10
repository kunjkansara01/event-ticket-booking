import "dotenv/config";

const isTest = process.env.NODE_ENV === "test" || !!process.env.VITEST;

export const config = {
  databaseUrl: isTest
    ? process.env.TEST_DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/tickets_test"
    : process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/tickets",
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-do-not-use-in-prod",
  jwtExpiresIn: "24h" as const,
  port: Number(process.env.PORT ?? 3000)
};
