import { useQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { useActiveHousehold } from "@/lib/session";
import { useHouseholdRecipeCount } from "@/modules/recipe/features/recipes/lib/queries";
import { shoppingListsQuery } from "@/modules/recipe/lib/queries";
import { sumItemCounts } from "@/modules/recipe/lib/today";

/** "71 Rezepte, 6 Sachen einzukaufen" on Alle Module; an unknown count is left out. Shell-free (manifest graph). */
export function RecipeStatusLine() {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const recipes = useHouseholdRecipeCount(householdId);
  const lists = useQuery({ ...shoppingListsQuery(householdId ?? ""), enabled: householdId !== null });
  const toBuy = lists.data ? sumItemCounts(lists.data.items) : undefined;
  const parts = [
    recipes === undefined ? null : t("recipe.status.recipes", { count: recipes }),
    toBuy === undefined || toBuy === 0 ? null : t("recipe.status.toBuy", { count: toBuy }),
  ].filter((part) => part !== null);
  return <>{parts.join(", ")}</>;
}
