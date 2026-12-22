/**
 * Ingredient list for the detail screen: grouped by section, amounts already scaled by the servings stepper and rendered
 * as German fractions, right-aligned in a column of their own so the names line up.
 *
 * `quantity: null` means "no amount given" and must never render as `0`; a vague amount ("n. B.") is quieter than a real
 * one, by the SAME null check `formatAmountWithUnit` uses.
 */
import type { RecipeIngredient } from "@toon/shared";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { formatAmountWithUnit, groupBySection } from "../lib/format";

export interface IngredientListProps {
  ingredients: readonly RecipeIngredient[];
  className?: string;
}

export function IngredientList({ ingredients, className }: IngredientListProps) {
  const t = useT();
  if (ingredients.length === 0) {
    return <p className="text-sm text-fg-muted">{t("recipe.recipes.ingredients.empty")}</p>;
  }

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {groupBySection(ingredients).map((group, groupIndex) => (
        <section key={group.section ?? `group-${groupIndex}`} className="flex flex-col">
          {group.section ? <h3 className="mb-1 font-bold text-brand-text">{group.section}</h3> : null}
          <ul className="flex flex-col divide-y divide-line">
            {group.items.map((ingredient, index) => (
              <li
                key={`${group.section ?? ""}-${ingredient.position}-${index}`}
                className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-4 py-3.5 text-item"
              >
                <span
                  className={cn(
                    "text-right font-bold tabular-nums",
                    ingredient.quantity != null ? "text-fg" : "font-medium text-fg-muted",
                  )}
                >
                  {formatAmountWithUnit(ingredient)}
                </span>
                <span className="break-words text-fg-body">
                  {ingredient.name}
                  {ingredient.note ? <span className="text-fg-muted"> {ingredient.note}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
