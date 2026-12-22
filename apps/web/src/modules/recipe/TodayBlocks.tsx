/**
 * The recipe module's blocks on Heute (ADR 0020): what is cooked today (`wide`) and the shopping list (`row`).
 *
 * In the manifest's STATIC import graph: no registry, no shell, no screen. Recipe titles and item names are content.
 */
import { useQuery } from "@tanstack/react-query";
import { formatQuantity, formatShoppingAmount, todayPlanDate } from "@toon/shared";
import { ChevronRight, Clock, ShoppingBasket, Utensils } from "lucide-react";
import type { ReactElement } from "react";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold, useCanMutate } from "@/lib/session";
import { useCheckShoppingItem } from "@/modules/recipe/features/shopping/lib/queries";
import { thumbnailUrl } from "@/modules/recipe/lib/api";
import { formatMinutes, formatServingsLabel } from "@/modules/recipe/lib/format";
import { planQuery, shoppingListQuery, shoppingListsQuery } from "@/modules/recipe/lib/queries";
import { activeShoppingList, dinnerOf } from "@/modules/recipe/lib/today";

const HEADLINE = "font-display text-display-lg font-bold lg:text-display-xl";

export function DinnerBlock(): ReactElement {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const today = todayPlanDate();
  const plan = useQuery({
    ...planQuery(householdId ?? "", { from: today, to: today }),
    enabled: householdId !== null,
  });
  const dinner = dinnerOf(plan.data?.items ?? [], today);

  if (!dinner) {
    return (
      <AppLink
        to="/recipe/plan"
        className="flex min-h-36 flex-1 flex-col justify-between gap-6 rounded-block bg-tone p-5 text-on-tone transition-transform duration-150 active:scale-[0.99]"
      >
        <span>
          <span className="eyebrow block">{t("recipe.today.cook")}</span>
          <span className={`${HEADLINE} mt-1.5 block`}>
            {plan.isPending && householdId !== null ? "\u00a0" : t("recipe.today.nothingPlanned")}
          </span>
        </span>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Utensils aria-hidden="true" className="size-4.5" />
          {t("recipe.today.planMeal")}
        </span>
      </AppLink>
    );
  }

  const { entry, more } = dinner;
  const { recipe } = entry;
  const image = thumbnailUrl(recipe);
  const servings = entry.servings ?? recipe.servingsAmount;
  const meta = [
    recipe.totalMinutes ? formatMinutes(recipe.totalMinutes) : null,
    servings ? formatServingsLabel(servings, recipe.servingsUnit) : null,
  ].filter((part) => part !== null);

  return (
    <AppLink
      to="/recipe/recipes/$recipeId"
      params={{ recipeId: recipe.id }}
      className="flex min-h-51 flex-1 overflow-hidden rounded-block bg-tone text-on-tone transition-transform duration-150 active:scale-[0.99] lg:flex-col-reverse"
    >
      <span className="flex min-w-0 flex-1 flex-col justify-between gap-4 py-4.5 pr-3 pl-5 lg:flex-none lg:p-5.5">
        <span>
          <span className="eyebrow block">{t(entry.cookedAt ? "recipe.today.cooked" : "recipe.today.cook")}</span>
          <span className={`${HEADLINE} mt-1.5 block break-words hyphens-auto`}>{recipe.title}</span>
          {more > 0 ? <span className="mt-1 block text-sm">{t("recipe.today.more", { count: more })}</span> : null}
        </span>
        {meta.length > 0 ? (
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <Clock aria-hidden="true" className="size-4.5 shrink-0" />
            <span className="min-w-0">{meta.join(" · ")}</span>
          </span>
        ) : null}
      </span>
      {image ? (
        <span className="relative w-38 shrink-0 sm:w-56 lg:min-h-64 lg:w-full lg:flex-1">
          <img src={image} alt="" className="absolute inset-0 size-full rounded-block object-cover" />
        </span>
      ) : null}
    </AppLink>
  );
}

/** How many open items the panel lists from `lg`. */
const PANEL_ITEMS = 7;

export function ShoppingBlock(): ReactElement | null {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { canMutate } = useCanMutate();
  const lists = useQuery({ ...shoppingListsQuery(householdId ?? ""), enabled: householdId !== null });
  const list = activeShoppingList(lists.data?.items ?? []);
  const detail = useQuery({
    ...shoppingListQuery(householdId ?? "", list?.id ?? ""),
    enabled: householdId !== null && list !== null,
  });
  const { check } = useCheckShoppingItem(householdId ?? "", list?.id ?? "");
  if (!list) return null;

  const items = detail.data?.items ?? [];
  const count = detail.data ? items.length : list.itemCount;
  const headline = count ? t("recipe.today.toBuy", { count }) : t("recipe.today.nothingToBuy");

  return (
    <section className="flex flex-1 flex-col rounded-block bg-tone-soft text-tone-soft-fg">
      <AppLink
        to="/recipe/shopping/$listId"
        params={{ listId: list.id }}
        className="flex min-h-19 items-center gap-3.5 rounded-block px-4.5 py-3.5"
      >
        <ShoppingBasket aria-hidden="true" className="size-6.5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{headline}</span>
          <span className="block truncate text-sm">
            {items.length > 0 ? <span className="lg:hidden">{items.map((item) => item.name).join(", ")}</span> : null}
            <span className={items.length > 0 ? "hidden lg:inline" : undefined}>{list.name}</span>
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5.5 shrink-0" />
      </AppLink>
      {items.length > 0 ? (
        <ul className="hidden flex-col divide-y divide-current/15 px-4.5 pb-3 lg:flex">
          {items.slice(0, PANEL_ITEMS).map((item) => (
            <li key={item.id} className="flex min-h-13 items-center gap-3">
              <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
              <span className="shrink-0 text-sm tabular-nums">{formatShoppingAmount(item, formatQuantity)}</span>
              <button
                type="button"
                disabled={!canMutate}
                aria-label={t("recipe.shopping.item.checkAriaLabel", { name: item.name })}
                onClick={() => check(item.id)}
                className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-55"
              >
                <span className="size-7 rounded-full border-2 border-current/60" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
