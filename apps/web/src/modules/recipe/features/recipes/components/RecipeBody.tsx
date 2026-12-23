/**
 * RecipeBody: everything below the hero, for the household's detail and for the page behind a share link (ADR 0023):
 * ingredients with the servings scaler, method, source, cook mode.
 *
 * Two markup branches on `useIsWideViewport()`, never both at once: a phone switches between ingredients and method, a
 * tablet shows them side by side. On a phone both panels stay mounted and are toggled with the `hidden` attribute, never a
 * conditional render: printing from a phone must still print both (print.css). It is a fragment, because they have to stay
 * direct children of `.recipe-print`.
 */
import { useState, type ReactNode } from "react";
import { ExternalLink, ListPlus, RotateCcw } from "lucide-react";
import type { RecipeDetail, SharedRecipe } from "@toon/shared";
import { Button, Card, Tabs } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useIsWideViewport } from "@/lib/viewport";
import { hostFromUrl, safeHttpUrl } from "@/modules/recipe/lib/format";
import type { RecipeReader } from "../lib/reader";
import { CookMode } from "./CookMode";
import { IngredientList } from "./IngredientList";
import { RecipeDetailBottomBar } from "./RecipeDetailBottomBar";
import { ServingsScaler } from "./ServingsScaler";
import { StepList } from "./StepList";

export interface RecipeBodyProps {
  recipe: Pick<RecipeDetail, "title" | "servingsUnit" | "sourceUrl" | "sourceName"> &
    Pick<SharedRecipe, "ingredients" | "steps">;
  reader: RecipeReader;
  /** "Zur Einkaufsliste"; `blocked` is why it cannot be used. Absent for a visitor, who has no list. */
  addToList?: { onSelect: () => void; blocked: string | undefined };
  /** The household's own notes, above the source. */
  notes?: ReactNode;
  /** Below the source. */
  byline?: ReactNode;
}

export function RecipeBody({ recipe, reader, addToList, notes, byline }: RecipeBodyProps) {
  const t = useT();
  const wide = useIsWideViewport();
  const [activeTab, setActiveTab] = useState<"ingredients" | "steps">("ingredients");
  const { baseServings, servings, checked } = reader;

  const scaledNote = reader.scaled ? (
    <p role="status" className="text-sm text-brand-text">
      {t("recipe.recipes.detail.scaledNote", { factor: Math.round(reader.factor * 100) / 100 })}
    </p>
  ) : null;

  const resetChecked =
    checked.doneCount > 0 ? (
      <Button
        data-print="hide"
        variant="ghost"
        className="min-h-11 px-3!"
        size="sm"
        onClick={checked.reset}
        leftIcon={<RotateCcw className="size-4" />}
      >
        {t("recipe.recipes.detail.resetChecked", { count: checked.doneCount })}
      </Button>
    ) : null;

  const about = (
    <>
      {notes}
      <RecipeSource url={recipe.sourceUrl} name={recipe.sourceName} />
      {byline}
    </>
  );

  return (
    <>
      {wide ? (
        <div className="relative -mt-12 bleed-gutter-inset grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-start gap-7 rounded-t-sheet bg-bg pt-6 lg:mt-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10 lg:pt-0">
          <Card className="flex flex-col gap-3 lg:sticky lg:top-6">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <h2 className="font-display text-display-lg font-bold">{t("recipe.recipes.ingredients.heading")}</h2>
              {baseServings ? (
                <div data-print="hide">
                  <ServingsScaler
                    value={servings}
                    baseValue={baseServings}
                    unit={recipe.servingsUnit}
                    onChange={reader.setServings}
                    size="md"
                  />
                </div>
              ) : null}
            </div>
            {scaledNote}
            <IngredientList ingredients={reader.ingredients} />
            {addToList && recipe.ingredients.length > 0 ? (
              <Button
                data-print="hide"
                variant="secondary"
                fullWidth
                leftIcon={<ListPlus className="size-5" />}
                disabled={addToList.blocked !== undefined}
                title={addToList.blocked}
                onClick={addToList.onSelect}
              >
                {t("recipe.recipes.detail.addToShoppingList")}
              </Button>
            ) : null}
          </Card>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h2 className="font-display text-display-lg font-bold">{t("recipe.recipes.steps.heading")}</h2>
              {resetChecked}
            </div>
            <StepList steps={recipe.steps} checked={checked} />
            {about}
          </div>
        </div>
      ) : (
        <>
          <div data-print="hide" className="relative -mt-12 bleed-gutter-inset rounded-t-sheet bg-bg pt-5">
            <Tabs
              variant="segmented"
              aria-label={recipe.title}
              value={activeTab}
              onChange={setActiveTab}
              items={[
                {
                  value: "ingredients",
                  label: t("recipe.recipes.detail.tabs.ingredients", { count: recipe.ingredients.length }),
                },
                {
                  value: "steps",
                  label: t("recipe.recipes.detail.tabs.steps", { count: recipe.steps.length }),
                },
              ]}
            />
          </div>

          <div hidden={activeTab !== "ingredients"} className="flex flex-col gap-3.5">
            {baseServings ? (
              <div data-print="hide" className="flex justify-center">
                <ServingsScaler
                  value={servings}
                  baseValue={baseServings}
                  unit={recipe.servingsUnit}
                  onChange={reader.setServings}
                  size="md"
                />
              </div>
            ) : null}
            {scaledNote}
            <IngredientList ingredients={reader.ingredients} />
            {about}
          </div>

          <div hidden={activeTab !== "steps"} className="flex flex-col gap-2">
            {resetChecked}
            <StepList steps={recipe.steps} checked={checked} />
          </div>

          <div className="flex-1" />

          <div data-print="hide" className="contents">
            <RecipeDetailBottomBar
              onCookMode={() => reader.setCooking(true)}
              cookModeDisabled={recipe.steps.length === 0}
              addToList={
                addToList && {
                  label: t("recipe.recipes.detail.addToShoppingList"),
                  onSelect: addToList.onSelect,
                  disabled: addToList.blocked !== undefined || recipe.ingredients.length === 0,
                  reason: addToList.blocked,
                }
              }
            />
          </div>
        </>
      )}

      {reader.cooking ? (
        <CookMode
          title={recipe.title}
          steps={recipe.steps}
          ingredients={reader.ingredients}
          checked={checked}
          onClose={() => reader.setCooking(false)}
        />
      ) : null}
    </>
  );
}

/** A licence-adjacent obligation on an imported recipe: it must survive on every breakpoint. */
function RecipeSource({ url, name }: { url: string | null | undefined; name: string | null | undefined }) {
  const t = useT();
  // Never render a server-supplied link straight into an href — see safeHttpUrl.
  const href = safeHttpUrl(url);
  if (!href && !name) return null;
  return (
    <Card padding="md">
      <h2 className="mb-1 font-display text-display-md font-bold">{t("recipe.recipes.detail.sourceHeading")}</h2>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          data-print-url=""
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-text hover:text-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {name ?? hostFromUrl(url) ?? href}
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
      ) : (
        <p className="text-fg">{name}</p>
      )}
    </Card>
  );
}
