/**
 * drizzle-kit config. Reads DATABASE_URL from the environment.
 *
 *   bun run db:generate   -> writes SQL into apps/api/drizzle
 *   bun run db:migrate    -> applies them (scripts/migrate.ts)
 *
 * No `db:studio`: drizzle-kit connects through `@libsql/client` or `better-sqlite3` only, and the repo has neither (ADR 0019).
 */
import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL ?? "file:../../data/local.db";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
