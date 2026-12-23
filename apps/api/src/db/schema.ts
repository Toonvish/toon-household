/**
 * The ONE Drizzle schema of toon-household (SPEC D7): one SQLite file, one schema,
 * one migration journal. It is split per owner and re-exported from here, so
 * `db/client.ts`, `drizzle.config.ts` and every service import this file only.
 *
 * - `schema/core.ts` — users/auth, households, members, invites, household_modules,
 *   legacy_ids (unprefixed core tables).
 * - `modules/recipe/schema.ts` — the 17 `recipe_` tables (M2). Its TS identifiers
 *   (`recipes`, `tags`, `cards`, …) are re-exported flat, so finance's schema (M3)
 *   must give its own identifiers a `finance` prefix (`financeTags`, …).
 * - `modules/finance/schema.ts` — the 11 `finance_` tables (M3), TS identifiers
 *   prefixed `finance…` (`financeTransactions`, `financeParticipants`, …).
 * - `modules/calendar/schema.ts` — the 8 `calendar_` tables (M8, ADR 0016; `calendar_feed_tokens` M9), TS
 *   identifiers prefixed `calendar…` (`calendarEntries`, `calendarResources`, …).
 * - `modules/contracts/schema.ts` (4 tables), `modules/notes/schema.ts` (2) and `modules/pantry/schema.ts` (1), M11,
 *   ADR 0022: SQL and TS names prefixed with the module's id.
 *
 * These re-exports are the one place outside `modules/index.ts` where the core names a
 * module path: drizzle needs every table in one schema object.
 */
export * from "./schema/core.ts";
export * from "../modules/recipe/schema.ts";
export * from "../modules/finance/schema.ts";
export * from "../modules/calendar/schema.ts";
export * from "../modules/contracts/schema.ts";
export * from "../modules/notes/schema.ts";
export * from "../modules/pantry/schema.ts";
