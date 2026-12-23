/** The stock; served at /api/households/:householdId/pantry/items (docs/API.md "Pantry module"). */
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { chain, householdModuleApi, RequireVerifiedEmail } from "../../../http/middleware.ts";

const params = { householdId: Schema.String };
const byId = { ...params, itemId: Schema.String };

export const PantryItemsGroup = HttpApiGroup.make("pantry.items")
  .add(
    /** GET /api/households/:householdId/pantry/items */
    HttpApiEndpoint.get("list", "/", { params }),
    /** POST /api/households/:householdId/pantry/items */
    HttpApiEndpoint.post("create", "/", { params }),
    /** PATCH /api/households/:householdId/pantry/items/:itemId */
    HttpApiEndpoint.patch("update", "/:itemId", { params: byId }),
    /** DELETE /api/households/:householdId/pantry/items/:itemId */
    HttpApiEndpoint.delete("remove", "/:itemId", { params: byId }),
    /** POST /api/households/:householdId/pantry/items/:itemId/adjust */
    HttpApiEndpoint.post("adjust", "/:itemId/adjust", { params: byId }),
    /** POST /api/households/:householdId/pantry/items/:itemId/use-up */
    HttpApiEndpoint.post("useUp", "/:itemId/use-up", { params: byId }),
  )
  .prefix("/items")
  .pipe(chain(RequireVerifiedEmail));

export const PantryItemsApi = householdModuleApi("pantry", HttpApi.make("pantry.items").add(PantryItemsGroup));
