/**
 * `Pantry`: the household's stock. Every by-id lookup filters by the household (D8).
 *
 * What is used up leaves the list, unless it should always be there (`minQuantity`): then it stays with 0 and without its
 * date, and "Nachkaufen" shows it. Two phones may tap at once, so a step is applied to what the database holds, inside a
 * transaction, never to an amount the client sends.
 */
import {
  type CreatePantryItemRequest,
  DEFAULT_LOCALE,
  type PantryItem,
  type UpdatePantryItemRequest,
  pantryQuantityAfter,
  roundPantryQuantity,
  serverText,
} from "@toon/shared";
import { and, asc, eq } from "drizzle-orm";
import { Clock, Context, Effect, Layer } from "effect";
import { Database } from "../../../db/database.ts";
import { type DatabaseError, NotFound, ValidationFailed } from "../../../lib/errors.ts";
import { toIso } from "../../../lib/http.ts";
import { type PantryItemRow, pantryItems } from "../schema.ts";

function toPantryItemDto(row: PantryItemRow): PantryItem {
  const { householdId: _householdId, createdAt, updatedAt, ...item } = row;
  return { ...item, createdAt: toIso(createdAt), updatedAt: toIso(updatedAt) };
}

/** 0 is no wish: "immer 0 da haben" would list nothing and keep an empty row. */
const minOrNull = (value: number | null) => (value ? roundPantryQuantity(value) : null);

type ChangeResult = Effect.Effect<PantryItem | null, NotFound | DatabaseError>;

export class Pantry extends Context.Service<
  Pantry,
  {
    readonly list: (householdId: string) => Effect.Effect<Array<PantryItem>, DatabaseError>;
    readonly create: (householdId: string, input: CreatePantryItemRequest) => Effect.Effect<PantryItem, DatabaseError>;
    readonly update: (
      householdId: string,
      itemId: string,
      input: UpdatePantryItemRequest,
    ) => Effect.Effect<PantryItem, NotFound | ValidationFailed | DatabaseError>;
    readonly remove: (householdId: string, itemId: string) => Effect.Effect<void, NotFound | DatabaseError>;
    /** `null`: that was the last one. */
    readonly adjust: (householdId: string, itemId: string, delta: number) => ChangeResult;
    /** "Aufgebraucht": all of it, whatever the amount. */
    readonly useUp: (householdId: string, itemId: string) => ChangeResult;
  }
>()("toon/api/modules/pantry/services/pantry.service/Pantry") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const database = yield* Database;

      const own = (householdId: string, itemId: string) =>
        and(eq(pantryItems.id, itemId), eq(pantryItems.householdId, householdId));

      const loadOr404 = Effect.fnUntraced(function* (householdId: string, itemId: string) {
        const row = (yield* database.use((db) =>
          db.select().from(pantryItems).where(own(householdId, itemId)).limit(1),
        ))[0];
        if (row === undefined) return yield* new NotFound();
        return row;
      });

      const save = Effect.fnUntraced(function* (row: PantryItemRow, patch: Partial<PantryItemRow>) {
        const next = { ...row, ...patch, updatedAt: yield* Clock.currentTimeMillis };
        yield* database.use((db) => db.update(pantryItems).set(next).where(eq(pantryItems.id, row.id)));
        return toPantryItemDto(next);
      });

      const finish = Effect.fnUntraced(function* (row: PantryItemRow) {
        if (row.minQuantity !== null) return yield* save(row, { quantity: 0, bestBefore: null, storedOn: null });
        yield* database.use((db) => db.delete(pantryItems).where(eq(pantryItems.id, row.id)));
        return null;
      });

      const list = Effect.fn("Pantry.list")(function* (householdId: string) {
        const rows = yield* database.use((db) =>
          db
            .select()
            .from(pantryItems)
            .where(eq(pantryItems.householdId, householdId))
            .orderBy(asc(pantryItems.name), asc(pantryItems.id)),
        );
        return rows.map(toPantryItemDto);
      });

      const create = Effect.fn("Pantry.create")(function* (householdId: string, input: CreatePantryItemRequest) {
        const now = yield* Clock.currentTimeMillis;
        const row: PantryItemRow = {
          id: crypto.randomUUID(),
          householdId,
          name: input.name,
          quantity: roundPantryQuantity(input.quantity),
          unit: input.unit || null,
          place: input.place,
          bestBefore: input.bestBefore ?? null,
          storedOn: input.storedOn ?? null,
          minQuantity: minOrNull(input.minQuantity ?? null),
          note: input.note || null,
          createdAt: now,
          updatedAt: now,
        };
        yield* database.use((db) => db.insert(pantryItems).values(row));
        return toPantryItemDto(row);
      });

      const update = Effect.fn("Pantry.update")(function* (
        householdId: string,
        itemId: string,
        input: UpdatePantryItemRequest,
      ) {
        const row = yield* loadOr404(householdId, itemId);
        const quantity = input.quantity === undefined ? row.quantity : roundPantryQuantity(input.quantity);
        const minQuantity = input.minQuantity === undefined ? row.minQuantity : minOrNull(input.minQuantity);
        if (quantity === 0 && minQuantity === null) {
          // Checked against the stored row, so not the request schema's: such an entry would be on no screen.
          const key = "server.pantry.quantityRequired";
          return yield* new ValidationFailed({
            text: key,
            details: [{ path: "quantity", code: "custom", message: serverText(DEFAULT_LOCALE, key), i18n: { key } }],
          });
        }
        return yield* save(row, {
          name: input.name ?? row.name,
          quantity,
          unit: input.unit === undefined ? row.unit : input.unit || null,
          place: input.place ?? row.place,
          bestBefore: input.bestBefore === undefined ? row.bestBefore : input.bestBefore,
          storedOn: input.storedOn === undefined ? row.storedOn : input.storedOn,
          minQuantity,
          note: input.note === undefined ? row.note : input.note || null,
        });
      });

      const remove = Effect.fn("Pantry.remove")(function* (householdId: string, itemId: string) {
        const removed = yield* database.use((db) =>
          db.delete(pantryItems).where(own(householdId, itemId)).returning({ id: pantryItems.id }),
        );
        if (removed.length === 0) return yield* new NotFound();
      });

      const adjust = Effect.fn("Pantry.adjust")(function* (householdId: string, itemId: string, delta: number) {
        return yield* database.transaction(
          Effect.gen(function* () {
            const row = yield* loadOr404(householdId, itemId);
            const quantity = pantryQuantityAfter(row.quantity, delta);
            return quantity === 0 ? yield* finish(row) : yield* save(row, { quantity });
          }),
        );
      });

      const useUp = Effect.fn("Pantry.useUp")(function* (householdId: string, itemId: string) {
        return yield* finish(yield* loadOr404(householdId, itemId));
      });

      return Pantry.of({ list, create, update, remove, adjust, useUp });
    }),
  );
}
