import type { MealPlanRangeResponse } from "@toon/shared";
import { Utensils } from "lucide-react";
import { dayItemsQuery, type DayItemsQuery, type DayRange } from "@/modules/day-items";
import { formatMinutes } from "./format";
import { planQuery } from "./queries";

/** The planned meals after the first day of the range: today's has its own block on Heute. Titles are content. */
export function recipeDayItems({ householdId, from, to }: DayRange): DayItemsQuery {
  return dayItemsQuery(planQuery(householdId, { from, to }), (plan: MealPlanRangeResponse) =>
    plan.items
      .filter((entry) => entry.plannedOn > from)
      .map((entry) => ({
        id: `recipe:${entry.id}`,
        date: entry.plannedOn,
        // Meals follow whatever has a time that day.
        order: "~",
        title: entry.recipe.title,
        detail: entry.recipe.totalMinutes ? formatMinutes(entry.recipe.totalMinutes) : undefined,
        icon: Utensils,
        to: "/recipe/recipes/$recipeId",
        params: { recipeId: entry.recipeId },
      })),
  );
}
