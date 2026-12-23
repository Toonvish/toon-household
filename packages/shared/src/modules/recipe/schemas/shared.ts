import { Schema, type Types } from "effect";
import { Int, Num, Str, nonnegative, positive } from "../../../core/schemas/checks.ts";
import { IdSchema } from "../../../core/schemas/common.ts";
import { DifficultySchema, RecipeIngredientSchema, RecipeStepSchema } from "./recipe.ts";

/**
 * What a share link shows of a recipe (ADR 0023): what one needs to cook it, and nothing about the household. Its name, the
 * author, the rating, the household's own notes, the free tags and when it was cooked stay private.
 */
export const SharedRecipeSchema = Schema.Struct({
  title: Str,
  description: Schema.NullOr(Str),
  imageUrl: Schema.NullOr(Str),
  sourceUrl: Schema.NullOr(Str),
  sourceName: Schema.NullOr(Str),
  servingsAmount: Schema.NullOr(Num.check(positive())),
  servingsUnit: Schema.NullOr(Str),
  prepMinutes: Schema.NullOr(Int.check(nonnegative())),
  cookMinutes: Schema.NullOr(Int.check(nonnegative())),
  totalMinutes: Schema.NullOr(Int.check(nonnegative())),
  difficulty: Schema.NullOr(DifficultySchema),
  /** The name of the course tag, "Hauptspeise". */
  course: Schema.NullOr(Str),
  ingredients: Schema.Array(Schema.Struct({ ...RecipeIngredientSchema.fields, id: IdSchema })),
  steps: Schema.Array(Schema.Struct({ ...RecipeStepSchema.fields, id: IdSchema })),
});
export type SharedRecipe = Types.DeepMutable<typeof SharedRecipeSchema.Type>;

export const SharedRecipeResponseSchema = Schema.Struct({ recipe: SharedRecipeSchema });
export type SharedRecipeResponse = Types.DeepMutable<typeof SharedRecipeResponseSchema.Type>;
