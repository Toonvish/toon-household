/**
 * Step list with a tappable "erledigt" state. The state lives in sessionStorage (see useCheckedSteps), so it survives
 * navigating away and back. The whole step is the button; its number turns into a check.
 */
import { Check } from "lucide-react";
import type { RecipeStepRecord } from "@toon/shared";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { groupBySection } from "../lib/format";
import type { CheckedSteps } from "../lib/hooks";

export interface StepListProps {
  steps: readonly RecipeStepRecord[];
  checked: CheckedSteps;
  className?: string;
}

export function StepList({ steps, checked, className }: StepListProps) {
  const t = useT();
  if (steps.length === 0) {
    return <p className="text-sm text-fg-muted">{t("recipe.recipes.steps.empty")}</p>;
  }

  let number = 0;

  return (
    <div className={cn("flex flex-col gap-6", className)}>
      {groupBySection(steps).map((group, groupIndex) => (
        <section key={group.section ?? `group-${groupIndex}`} className="flex flex-col gap-2">
          {group.section ? <h3 className="font-bold text-brand-text">{group.section}</h3> : null}
          <ol className="flex flex-col gap-2">
            {group.items.map((step) => {
              number += 1;
              const done = checked.isDone(step.id);
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    aria-pressed={done}
                    onClick={() => checked.toggle(step.id)}
                    className="grid w-full grid-cols-[2.5rem_minmax(0,1fr)] gap-3.5 rounded-card py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-10 place-items-center rounded-full font-display text-display-sm font-bold tabular-nums",
                        done ? "bg-tone text-on-tone" : "bg-tone-soft text-tone-soft-fg",
                      )}
                    >
                      {done ? <Check className="size-5" /> : number}
                    </span>
                    <span
                      className={cn(
                        "pt-1.5 text-base leading-relaxed break-words",
                        done ? "text-fg-muted line-through decoration-1" : "text-fg-body",
                      )}
                    >
                      {step.text}
                    </span>
                    <span className="sr-only">
                      {done ? t("recipe.recipes.steps.doneSr") : t("recipe.recipes.steps.markDoneSr")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
