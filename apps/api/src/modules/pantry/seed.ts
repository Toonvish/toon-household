/** The pantry module's demo content for `bun run seed`; idempotent (a household with any item is left alone), not enabled here. */
import { type PantryPlace, addCalendarDays } from "@toon/shared";
import { eq } from "drizzle-orm";
import { Clock, Console, DateTime, Effect } from "effect";
import { Database } from "../../db/database.ts";
import type { SeedDemoContext } from "../types.ts";
import { pantryItems } from "./schema.ts";

/** name, quantity, unit, place, days until the date (or null), "immer da haben" (or null) */
const STOCK: ReadonlyArray<[string, number, string, PantryPlace, number | null, number | null]> = [
  ["Lachsfilet", 2, "Stück", "freezer", 2, null],
  ["Bolognese", 3, "Portionen", "freezer", null, null],
  ["Erbsen", 1, "Packung", "freezer", 240, null],
  ["Pesto", 1, "Glas", "fridge", 16, null],
  ["Butter", 2, "Packungen", "fridge", 27, 1],
  ["Hafermilch", 3, "Packungen", "pantry", 6, 2],
  ["Spaghetti", 0, "Packungen", "pantry", null, 2],
  ["Passierte Tomaten", 1, "Dose", "pantry", 400, 4],
  ["Kokosmilch", 1, "Dose", "cellar", -3, null],
];

export const seedPantryDemo = Effect.fn("pantry.seedDemo")(function* ({ householdId }: SeedDemoContext) {
  const database = yield* Database;
  const present = yield* database.use((db) =>
    db.select({ id: pantryItems.id }).from(pantryItems).where(eq(pantryItems.householdId, householdId)).limit(1),
  );
  if (present.length > 0) {
    yield* Console.log("[seed] pantry demo already present");
    return;
  }
  const now = yield* Clock.currentTimeMillis;
  const today = DateTime.formatIsoDate(DateTime.makeZonedUnsafe(yield* DateTime.now, { timeZone: "Europe/Berlin" }));
  yield* database.use((db) =>
    db.insert(pantryItems).values(
      STOCK.map(([name, quantity, unit, place, days, minQuantity]) => ({
        id: crypto.randomUUID(),
        householdId,
        name,
        quantity,
        unit,
        place,
        bestBefore: days === null ? null : addCalendarDays(today, days),
        storedOn: quantity === 0 ? null : addCalendarDays(today, -19),
        minQuantity,
        note: null,
        createdAt: now,
        updatedAt: now,
      })),
    ),
  );
  yield* Console.log(`[seed] pantry demo: ${STOCK.length} items`);
});
