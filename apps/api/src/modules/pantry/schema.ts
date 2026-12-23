/**
 * Drizzle (SQLite) schema of the pantry module (`docs/modules/pantry.md`, ADR 0022): one table, the stock. Conventions as in
 * the calendar's schema: prefixed names, text ids, integer milliseconds from the Clock, dates as `YYYY-MM-DD` text.
 */
import type { PantryPlace } from "@toon/shared";
import { sql } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { households } from "../../db/schema/core.ts";

const DATE_GLOB = "[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]";

export const pantryItems = sqliteTable(
  "pantry_items",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // An amount of food, not money: a real, rounded to three decimals by the service.
    quantity: real("quantity").notNull(),
    unit: text("unit"),
    place: text("place").$type<PantryPlace>().notNull(),
    bestBefore: text("best_before"),
    storedOn: text("stored_on"),
    minQuantity: real("min_quantity"),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    index("pantry_items_household_idx").on(t.householdId),
    check("pantry_items_quantity", sql`${t.quantity} >= 0`),
    check("pantry_items_min_quantity", sql`${t.minQuantity} is null or ${t.minQuantity} >= 0`),
    check("pantry_items_place", sql`${t.place} in ('freezer', 'fridge', 'pantry', 'cellar')`),
    check(
      "pantry_items_best_before",
      sql`${t.bestBefore} is null or ${t.bestBefore} glob ${sql.raw(`'${DATE_GLOB}'`)}`,
    ),
    check("pantry_items_stored_on", sql`${t.storedOn} is null or ${t.storedOn} glob ${sql.raw(`'${DATE_GLOB}'`)}`),
  ],
);
export type PantryItemRow = typeof pantryItems.$inferSelect;

export const pantryTables = { pantryItems };
