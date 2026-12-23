import type { LocaleCatalog } from "@toon/shared";
import type { TodayCatalog } from "./today.de.ts";

export const todayEn: LocaleCatalog<TodayCatalog> = {
  "recipe.nav.library": "Library",
  "recipe.nav.plan": "Meal plan",
  "recipe.create.fromLink": "From a link",
  "recipe.create.fromPhoto": "From a photo",
  "recipe.create.byHand": "By hand",
  "recipe.create.quickLabel": "Quickly onto the shopping list",
  "recipe.create.quickPlaceholder": "e.g. 500 g mushrooms",
  "recipe.create.quickAdded": "{name} is on “{list}”",
  "recipe.today.cook": "Cook today",
  "recipe.today.cooked": "Cooked today",
  "recipe.today.nothingPlanned": "Nothing planned yet",
  "recipe.today.planMeal": "Pick a dish",
  "recipe.today.more": { one: "and 1 more dish", other: "and {count} more dishes" },
  "recipe.today.toBuy": { one: "1 thing to buy", other: "{count} things to buy" },
  "recipe.today.nothingToBuy": "Nothing to buy",
  "recipe.share.about":
    "Anyone with the link can view the recipe without signing in. Rating, notes and your group stay private.",
  "recipe.status.recipes": { one: "1 recipe", other: "{count} recipes" },
  "recipe.status.toBuy": { one: "1 thing to buy", other: "{count} things to buy" },
};
