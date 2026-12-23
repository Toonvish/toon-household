/** Reading a recipe: the servings it is scaled to, the steps that are done, cook mode. For the household and for a share link. */
import { useMemo, useState } from "react";
import { scaleIngredients, type RecipeDetail, type SharedRecipe } from "@toon/shared";
import { useCheckedSteps, type CheckedSteps } from "./hooks";

type Scalable = Pick<RecipeDetail, "servingsAmount"> & Pick<SharedRecipe, "ingredients">;

export interface RecipeReader {
  /** What the recipe was written for; `null` when it does not say. */
  baseServings: number | null;
  servings: number;
  setServings: (servings: number) => void;
  factor: number;
  scaled: boolean;
  /** Scaled to `servings`. */
  ingredients: SharedRecipe["ingredients"];
  checked: CheckedSteps;
  cooking: boolean;
  setCooking: (cooking: boolean) => void;
}

/** `id` keeps the ticked steps of two recipes apart. */
export function useRecipeReader(recipe: Scalable | undefined, id: string | undefined): RecipeReader {
  const [override, setServings] = useState<number | null>(null);
  const [cooking, setCooking] = useState(false);
  const checked = useCheckedSteps(id);

  const baseServings =
    typeof recipe?.servingsAmount === "number" && recipe.servingsAmount > 0 ? recipe.servingsAmount : null;
  const servings = override ?? baseServings ?? 1;
  const factor = baseServings ? servings / baseServings : 1;
  const scaled = Math.abs(factor - 1) > 0.0001;

  /**
   * Local scaling: `scaleIngredients` throws RangeError for factor <= 0, which the
   * stepper can never produce (it clamps at 0.5), but guard anyway.
   */
  const ingredients = useMemo(() => {
    if (!recipe) return [];
    if (!scaled) return recipe.ingredients;
    try {
      return scaleIngredients(recipe.ingredients, factor, { keepNonScalingUnits: true });
    } catch {
      return recipe.ingredients;
    }
  }, [recipe, scaled, factor]);

  return { baseServings, servings, setServings, factor, scaled, ingredients, checked, cooking, setCooking };
}
