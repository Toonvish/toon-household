/**
 * RecipeFacts: the line of facts under a recipe's title: how long, how many, when it was last planned and cooked, how
 * hard and how good. Every fact is its icon plus text; what the recipe does not say is left out.
 */
import type { ReactNode } from "react";
import { CalendarDays, ChefHat, Clock, Gauge, Star, Users } from "lucide-react";
import type { RecipeDetail } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { formatRelative } from "@/modules/recipe/lib/format";
import { DIFFICULTY_LABEL_KEYS } from "../lib/difficultyLabels";
import { optionalMinutes, optionalServings } from "../lib/format";

export interface RecipeFactsProps {
  recipe: Pick<
    RecipeDetail,
    "servingsAmount" | "servingsUnit" | "prepMinutes" | "cookMinutes" | "totalMinutes" | "difficulty"
  > &
    // The household's own; the page behind a share link has neither.
    Partial<Pick<RecipeDetail, "lastCookedAt" | "rating">>;
  /** "Zuletzt geplant: …", already composed. */
  lastPlanned?: string;
}

export function RecipeFacts({ recipe, lastPlanned }: RecipeFactsProps) {
  const t = useT();
  const total = optionalMinutes(recipe.totalMinutes);
  const prep = optionalMinutes(recipe.prepMinutes);
  const cook = optionalMinutes(recipe.cookMinutes);
  const parts = [
    prep && prep !== total ? `${t("recipe.recipes.detail.meta.prep")} ${prep}` : "",
    cook && cook !== total ? `${t("recipe.recipes.detail.meta.cook")} ${cook}` : "",
  ].filter(Boolean);
  const time = total ? [total, ...(parts.length > 0 ? [`(${parts.join(", ")})`] : [])].join(" ") : parts.join(", ");
  const servings = optionalServings(recipe.servingsAmount, recipe.servingsUnit);

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-control font-semibold">
      {time ? <Fact icon={<Clock />}>{time}</Fact> : null}
      {servings ? <Fact icon={<Users />}>{servings}</Fact> : null}
      {recipe.difficulty ? <Fact icon={<Gauge />}>{t(DIFFICULTY_LABEL_KEYS[recipe.difficulty])}</Fact> : null}
      {typeof recipe.rating === "number" && recipe.rating > 0 ? (
        <Fact icon={<Star className="fill-current" />}>{`${recipe.rating} / 5`}</Fact>
      ) : null}
      {lastPlanned ? <Fact icon={<CalendarDays />}>{lastPlanned}</Fact> : null}
      {recipe.lastCookedAt ? (
        <Fact icon={<ChefHat />}>
          {t("recipe.recipes.list.cookedRelative", { relative: formatRelative(recipe.lastCookedAt) })}
        </Fact>
      ) : null}
    </ul>
  );
}

function Fact({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <li className="flex items-center gap-2 [&_svg]:size-4.5 [&_svg]:shrink-0">
      <span aria-hidden="true">{icon}</span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
