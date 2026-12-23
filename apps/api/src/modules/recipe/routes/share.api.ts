/**
 * A recipe's share link (ADR 0023; docs/API.md "Recipe module"): the household manages it at
 * /api/households/:householdId/recipe/recipes/:recipeId/share, whoever has it reads the recipe at
 * /api/recipe/shared/:token, without a session.
 */
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { chain, householdModuleApi, publicModuleApi, RequireVerifiedEmail } from "../../../http/middleware.ts";

const params = { householdId: Schema.String, recipeId: Schema.String };

export const RecipeShareGroup = HttpApiGroup.make("recipe.share")
  .add(
    /** GET /api/households/:householdId/recipe/recipes/:recipeId/share */
    HttpApiEndpoint.get("get", "/", { params }),
    /** POST /api/households/:householdId/recipe/recipes/:recipeId/share */
    HttpApiEndpoint.post("create", "/", { params }),
    /** DELETE /api/households/:householdId/recipe/recipes/:recipeId/share */
    HttpApiEndpoint.delete("end", "/", { params }),
  )
  .prefix("/recipes/:recipeId/share")
  .pipe(chain(RequireVerifiedEmail));

export const RecipeShareApi = householdModuleApi("recipe", HttpApi.make("recipe.share").add(RecipeShareGroup));

export const RecipeSharedGroup = HttpApiGroup.make("recipe.shared").add(
  /** GET /api/recipe/shared/:token */
  HttpApiEndpoint.get("get", "/shared/:token", { params: { token: Schema.String } }),
);

export const RecipeSharedApi = publicModuleApi("recipe", HttpApi.make("recipe.shared").add(RecipeSharedGroup));
