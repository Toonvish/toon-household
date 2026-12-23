import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { ShareLinks } from "../../../core/services/share/shareLinks.ts";
import { CurrentMembership } from "../../../http/context.ts";
import { UNINTERRUPTIBLE } from "../../../http/middleware.ts";
import { json, noContent, sharedJson } from "../../../http/response.ts";
import { NotFound } from "../../../lib/errors.ts";
import { toSharedRecipe } from "../services/recipes/mappers.ts";
import { Recipes } from "../services/recipes/recipes.service.ts";
import { RecipeShareApi, RecipeSharedApi } from "./share.api.ts";

/** The recipe of the path as the household's own; `404 not_found` for another household's (D8). */
const ownRecipe = Effect.fnUntraced(function* (recipeId: string) {
  const { householdId } = yield* CurrentMembership;
  yield* (yield* Recipes).loadRecipeRow(householdId, recipeId);
  return { moduleId: "recipe", householdId, entityId: recipeId } as const;
});

export const recipeShareHandlers = HttpApiBuilder.group(RecipeShareApi, "recipe.share", (handlers) =>
  handlers
    /** GET / — the link, or `null`. */
    .handle(
      "get",
      Effect.fn("recipe.share.get")(function* ({ params }) {
        const links = yield* ShareLinks;
        return json({ share: yield* links.get(yield* ownRecipe(params.recipeId)) });
      }),
      UNINTERRUPTIBLE,
    )
    /** POST / — the link that is there, or a new one. */
    .handle(
      "create",
      Effect.fn("recipe.share.create")(function* ({ params }) {
        const links = yield* ShareLinks;
        return json({ share: yield* links.create(yield* ownRecipe(params.recipeId)) });
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "end",
      Effect.fn("recipe.share.end")(function* ({ params }) {
        const links = yield* ShareLinks;
        yield* links.end(yield* ownRecipe(params.recipeId));
        return noContent();
      }),
      UNINTERRUPTIBLE,
    ),
);

export const recipeSharedHandlers = HttpApiBuilder.group(RecipeSharedApi, "recipe.shared", (handlers) =>
  handlers.handle(
    "get",
    Effect.fn("recipe.shared.get")(function* ({ params }) {
      const { householdId, entityId } = yield* (yield* ShareLinks).resolve("recipe", params.token);
      const recipe = yield* (yield* Recipes)
        .getRecipeDetail(householdId, entityId)
        // The service's own 404 has another text; every refusal of a link reads the same.
        .pipe(Effect.catchTag("NotFound", () => Effect.fail(new NotFound())));
      return sharedJson({ recipe: toSharedRecipe(recipe) });
    }),
    UNINTERRUPTIBLE,
  ),
);
