/**
 * Cook Mode: full-screen, large type, one step at a time, readable from an arm's length away.
 *
 * - requests a Screen Wake Lock (feature-detected, silent when unsupported)
 * - swipe or arrow keys to move between steps
 * - the scaled ingredient list is one tap away, and always beside the step from `lg`
 * - Escape closes it, focus is trapped to the overlay's own controls
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, ListOrdered, X } from "lucide-react";
import type { RecipeIngredient, RecipeStepRecord } from "@toon/shared";
import { Button, IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { formatAmountWithUnit } from "../lib/format";
import { useWakeLock, type CheckedSteps } from "../lib/hooks";

export interface CookModeProps {
  title: string;
  steps: readonly RecipeStepRecord[];
  /** Already scaled to the chosen servings. */
  ingredients: readonly RecipeIngredient[];
  checked: CheckedSteps;
  onClose: () => void;
}

/** As large as the step's length allows: a long one must not scroll away under wet hands. */
function stepSize(text: string): string {
  if (text.length <= 160) return "text-display-xl lg:text-display-3xl";
  if (text.length <= 360) return "text-display-lg lg:text-display-xl";
  return "text-display-md lg:text-display-lg";
}

export function CookMode({ title, steps, ingredients, checked, onClose }: CookModeProps) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const { supported, held } = useWakeLock(true);

  const last = Math.max(0, steps.length - 1);
  const step = steps[Math.min(index, last)];

  const go = useCallback(
    (delta: number) => {
      setIndex((current) => Math.min(last, Math.max(0, current + delta)));
    },
    [last],
  );

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  // Lock background scrolling while the overlay is open.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        go(1);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, onClose]);

  if (!step) {
    return null;
  }

  const done = checked.isDone(step.id);
  const wakeLockLabel = held
    ? t("recipe.recipes.cookMode.wakeLock.active")
    : t("recipe.recipes.cookMode.wakeLock.inactiveText");

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={t("recipe.recipes.cookMode.dialogLabel", { title })}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-bg pb-safe text-fg outline-none lg:flex-row"
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchStartX.current;
        touchStartX.current = null;
        const end = event.changedTouches[0]?.clientX;
        if (start === null || end === undefined) return;
        const delta = end - start;
        if (Math.abs(delta) < 60) return;
        go(delta < 0 ? 1 : -1);
      }}
    >
      {/* The band: on top of a phone, the whole left side from `lg`. */}
      <header className="flex max-h-[55dvh] shrink-0 flex-col gap-3 rounded-b-sheet bg-band px-gutter pb-4 text-band-fg lg:max-h-none lg:w-93 lg:gap-5 lg:rounded-r-sheet lg:rounded-bl-none lg:pb-6 lg:[--gutter:1.75rem]">
        <div className="flex items-center gap-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] lg:pt-7">
          <IconButton label={t("recipe.recipes.cookMode.closeAction")} icon={<X />} variant="scrim" onClick={onClose} />
          <h2 className="min-w-0 flex-1 truncate font-display text-display-sm font-bold lg:sr-only">{title}</h2>
          <span className="hidden flex-1 lg:block" />
          {supported ? (
            <span
              role="img"
              aria-label={wakeLockLabel}
              title={held ? wakeLockLabel : t("recipe.recipes.cookMode.wakeLock.inactiveTitle")}
              className={cn("flex size-6 shrink-0 items-center justify-center", !held && "opacity-45")}
            >
              <Eye aria-hidden="true" className="size-5" />
            </span>
          ) : null}
          <IconButton
            label={t("recipe.recipes.ingredients.heading")}
            icon={<ListOrdered />}
            aria-expanded={showIngredients}
            onClick={() => setShowIngredients((value) => !value)}
            className={cn("-mr-1.5 lg:hidden", showIngredients && "bg-band-chip")}
          />
        </div>

        <p
          aria-hidden="true"
          className="hidden font-display text-display-xl font-bold break-words hyphens-auto lg:block"
        >
          {title}
        </p>

        <div className={cn("min-h-0 flex-1 overflow-y-auto lg:block", !showIngredients && "hidden")}>
          <h3 className="sr-only">{t("recipe.recipes.ingredients.heading")}</h3>
          <ul className="flex flex-col divide-y divide-band-fg/20 text-item">
            {ingredients.map((ingredient, position) => (
              <li
                key={`${ingredient.name}-${position}`}
                className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-3.5 py-2.5"
              >
                <span className="text-right font-bold tabular-nums">{formatAmountWithUnit(ingredient)}</span>
                <span className="break-words">{ingredient.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col px-gutter pt-5 pb-4 lg:px-12! lg:pt-9 lg:pb-8">
        <div
          className="flex h-1.5 shrink-0 gap-1"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
          aria-label={t("recipe.recipes.cookMode.progressAriaLabel")}
        >
          {steps.map((segment, position) => (
            <span
              key={segment.id}
              className={cn(
                "h-full min-w-0 flex-1 rounded-full transition-colors duration-150",
                position <= index ? "bg-brand" : "bg-line",
              )}
            />
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto py-5">
          {/* `my-auto`, not `justify-center`: a step taller than the screen would lose its first lines to the latter. */}
          <div className="my-auto flex flex-col gap-3 px-1">
            <p className="text-control font-semibold text-fg-muted">
              {t("recipe.recipes.cookMode.stepOf", { current: index + 1, total: steps.length })}
              {step.section ? `, ${step.section}` : ""}
            </p>
            <p
              aria-live="polite"
              className={cn(
                "max-w-[30ch] font-display leading-tight! font-bold break-words whitespace-pre-line",
                stepSize(step.text),
              )}
            >
              {step.text}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <IconButton
            label={t("recipe.recipes.cookMode.back")}
            icon={<ArrowLeft />}
            variant="surface"
            disabled={index === 0}
            onClick={() => go(-1)}
            className="size-15!"
          />
          <IconButton
            label={done ? t("recipe.recipes.cookMode.doneLabel") : t("recipe.recipes.cookMode.finish")}
            icon={<Check />}
            variant="surface"
            aria-pressed={done}
            onClick={() => checked.toggle(step.id)}
            className={cn("size-15!", done && "bg-tone-soft! text-tone-soft-fg!")}
          />
          <span className="hidden flex-1 lg:block" />
          {index < last ? (
            <Button
              size="lg"
              fullWidth
              className="lg:w-72!"
              rightIcon={<ArrowRight className="size-5" />}
              onClick={() => {
                if (!done) checked.toggle(step.id);
                go(1);
              }}
            >
              {t("recipe.recipes.cookMode.next")}
            </Button>
          ) : (
            <Button size="lg" fullWidth className="lg:w-72!" onClick={onClose}>
              {t("recipe.recipes.cookMode.finish")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
