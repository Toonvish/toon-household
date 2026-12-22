/** The pure rules behind the recipe module's Home blocks and status line (ADR 0020). */
import type { MealPlanEntry, PlanDate, ShoppingList } from "@toon/shared";

type EntryOrder = Pick<MealPlanEntry, "plannedOn" | "position" | "cookedAt">;

/** What the "Heute kochen" block shows: today's first meal nobody has cooked yet, else the last one; and how many more there are. */
export function dinnerOf<T extends EntryOrder>(
  entries: readonly T[],
  today: PlanDate,
): { entry: T; more: number } | null {
  const meals = entries.filter((entry) => entry.plannedOn === today).sort((a, b) => a.position - b.position);
  const entry = meals.find((meal) => !meal.cookedAt) ?? meals[meals.length - 1];
  return entry ? { entry, more: meals.length - 1 } : null;
}

/**
 * The list Home and the quick entry mean: the household's primary list, else the first of the listing (the order
 * `/recipe/shopping` shows), else none.
 */
export function activeShoppingList<T extends Pick<ShoppingList, "id" | "isPrimary">>(lists: readonly T[]): T | null {
  return lists.find((list) => list.isPrimary === true) ?? lists[0] ?? null;
}

/** All lists' open items; `undefined` (unknown, rendered as nothing) while one list carries no count. */
export function sumItemCounts(lists: readonly { itemCount?: number | undefined }[]): number | undefined {
  return lists.reduce<number | undefined>((total, list) => {
    if (total === undefined || list.itemCount === undefined) return undefined;
    return total + list.itemCount;
  }, 0);
}
