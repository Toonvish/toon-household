/**
 * drizzle over the client of `./sqlite.ts` (ADR 0019).
 *
 * drizzle's `libsql` driver is the asynchronous SQLite session this app needs (`./sqlite.ts` says why not
 * `bun-sqlite`). Its `driver-core` entry imports no client package at run time; its declarations do, and they mark
 * `construct` internal, so both functions are typed here, once. Imports nothing of the app but types: the migration
 * tests and the fixture builder load it without the environment.
 */
import type { ExtractTablesWithRelations } from "drizzle-orm";
import * as driverCore from "drizzle-orm/libsql/driver-core";
import { migrate as migrateLibsql } from "drizzle-orm/libsql/migrator";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Client, ResultSet } from "./sqlite.ts";

export type DrizzleOver<TSchema extends Record<string, unknown>> = BaseSQLiteDatabase<
  "async",
  ResultSet,
  TSchema,
  ExtractTablesWithRelations<TSchema>
>;

interface DrizzleConfig<TSchema> {
  readonly schema?: TSchema;
  readonly logger?: boolean;
}

const { construct } = driverCore as unknown as {
  readonly construct: <TSchema extends Record<string, unknown>>(
    client: Client,
    config?: DrizzleConfig<TSchema>,
  ) => DrizzleOver<TSchema>;
};

/** A drizzle instance over an open client. */
export function drizzle<TSchema extends Record<string, unknown> = Record<string, never>>(
  client: Client,
  config: DrizzleConfig<TSchema> = {},
): DrizzleOver<TSchema> {
  return construct(client, config);
}

/** Applies the pending migrations of a folder drizzle-kit wrote, all in one `Client.migrate`. */
export function migrate<TSchema extends Record<string, unknown>>(
  db: DrizzleOver<TSchema>,
  config: { readonly migrationsFolder: string },
): Promise<void> {
  return migrateLibsql(db as never, config);
}
