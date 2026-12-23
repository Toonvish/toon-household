import { useQuery } from "@tanstack/react-query";
import { useAddShoppingItems } from "@/modules/recipe/features/shopping/lib/queries";
import { shoppingListQuery, shoppingListsQuery } from "@/modules/recipe/lib/queries";
import { activeShoppingList } from "@/modules/recipe/lib/today";
import type { ShoppingTarget } from "@/modules/types";

/**
 * The manifest's `useShoppingTarget` (ADR 0022): the household's primary list, through the same offline outbox as the list
 * screen. Shell-free, like everything the manifest imports.
 */
export function useRecipeShoppingTarget(householdId: string | null): ShoppingTarget | null {
  const lists = useQuery({ ...shoppingListsQuery(householdId ?? ""), enabled: householdId !== null });
  const list = activeShoppingList(lists.data?.items ?? []);
  const detail = useQuery({
    ...shoppingListQuery(householdId ?? "", list?.id ?? ""),
    enabled: householdId !== null && list !== null,
  });
  const { add } = useAddShoppingItems(householdId ?? "", list?.id ?? "");
  if (householdId === null || !list) return null;
  const open = new Set((detail.data?.items ?? []).map((item) => item.name.toLocaleLowerCase()));
  return {
    listName: list.name,
    has: (name) => open.has(name.toLocaleLowerCase()),
    add: (items) => add(items.map((item) => ({ ...item, unit: item.unit ?? undefined }))),
  };
}
