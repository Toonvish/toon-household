import {
  AdjustPantryItemRequestSchema,
  CreatePantryItemRequestSchema,
  UpdatePantryItemRequestSchema,
} from "@toon/shared";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { CurrentMembership } from "../../../http/context.ts";
import { UNINTERRUPTIBLE } from "../../../http/middleware.ts";
import { jsonBody } from "../../../http/request.ts";
import { created, json, noContent } from "../../../http/response.ts";
import { Pantry } from "../services/pantry.service.ts";
import { PantryItemsApi } from "./items.api.ts";

export const pantryItemsHandlers = HttpApiBuilder.group(PantryItemsApi, "pantry.items", (handlers) =>
  handlers
    /** GET / — the whole stock by name. */
    .handle(
      "list",
      Effect.fn("pantry.items.list")(function* () {
        const pantry = yield* Pantry;
        const { householdId } = yield* CurrentMembership;
        return json({ items: yield* pantry.list(householdId) });
      }),
      UNINTERRUPTIBLE,
    )
    /** POST / — 201. */
    .handle(
      "create",
      Effect.fn("pantry.items.create")(function* () {
        const body = yield* jsonBody(CreatePantryItemRequestSchema);
        const pantry = yield* Pantry;
        const { householdId } = yield* CurrentMembership;
        const item = yield* pantry.create(householdId, body);
        return created(item, `/api/households/${householdId}/pantry/items/${item.id}`);
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "update",
      Effect.fn("pantry.items.update")(function* ({ params }) {
        const body = yield* jsonBody(UpdatePantryItemRequestSchema);
        const pantry = yield* Pantry;
        const { householdId } = yield* CurrentMembership;
        return json(yield* pantry.update(householdId, params.itemId, body));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "remove",
      Effect.fn("pantry.items.remove")(function* ({ params }) {
        const pantry = yield* Pantry;
        const { householdId } = yield* CurrentMembership;
        yield* pantry.remove(householdId, params.itemId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /:itemId/adjust — `{ delta }`; `{ item: null }` when that was the last of it. */
    .handle(
      "adjust",
      Effect.fn("pantry.items.adjust")(function* ({ params }) {
        const body = yield* jsonBody(AdjustPantryItemRequestSchema);
        const pantry = yield* Pantry;
        const { householdId } = yield* CurrentMembership;
        return json({ item: yield* pantry.adjust(householdId, params.itemId, body.delta) });
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /:itemId/use-up — `{ item: null }`, or the item with 0 when it should always be there. */
    .handle(
      "useUp",
      Effect.fn("pantry.items.useUp")(function* ({ params }) {
        const pantry = yield* Pantry;
        const { householdId } = yield* CurrentMembership;
        return json({ item: yield* pantry.useUp(householdId, params.itemId) });
      }),
      UNINTERRUPTIBLE,
    ),
);
