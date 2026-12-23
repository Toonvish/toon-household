/**
 * A recipe behind a share link (`/shared/recipe/$token`, ADR 0023): to read, to scale, to cook from, to print, without an
 * account. The household's page is `RecipeDetailPage`; both show the same hero and the same `RecipeBody`.
 */
import { ChefHat, Copy, Printer } from "lucide-react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { SharedGone } from "@/components/share/SharedGone";
import { Button, ErrorState, IconButton, LoadingBlock, useToast } from "@/components/ui";
import { isApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { useRouteParam } from "@/lib/nav";
import { copyToClipboard } from "@/lib/share";
import { useIsWideViewport } from "@/lib/viewport";
import { mediaUrl } from "@/modules/recipe/lib/api";
import { RecipeBody } from "./components/RecipeBody";
import { RecipeFacts } from "./components/RecipeFacts";
import { RecipeHero } from "./components/RecipeHero";
import { recipeToPlainText } from "./lib/format";
import { useSharedRecipe } from "./lib/queries";
import { useRecipeReader } from "./lib/reader";
import "./print.css";

export default function SharedRecipePage() {
  const t = useT();
  const toast = useToast();
  const wide = useIsWideViewport();
  const token = useRouteParam("token") ?? "";
  const query = useSharedRecipe(token);
  const recipe = query.data;
  const reader = useRecipeReader(recipe, `shared:${token}`);

  if (!recipe) {
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader />
        {query.isPending ? (
          <LoadingBlock label={t("recipe.recipes.detail.loading")} />
        ) : isApiError(query.error) && query.error.isNotFound ? (
          <SharedGone />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }

  async function copy() {
    if (!recipe) return;
    const text = recipeToPlainText({ ...recipe, servingsAmount: reader.servings, ingredients: reader.ingredients });
    if (await copyToClipboard(text)) toast.success(t("recipe.recipes.detail.copiedToast"));
    else toast.error(t("recipe.recipes.detail.copyUnavailableToast"));
  }

  return (
    <article className="recipe-print flex flex-1 flex-col gap-4">
      <RecipeHero
        standalone
        title={recipe.title}
        image={mediaUrl(recipe.imageUrl)}
        imageAlt={t("recipe.recipes.detail.imageAlt", { title: recipe.title })}
        tags={recipe.course === null ? [] : [{ name: recipe.course, kind: "course" }]}
        actions={
          <>
            <IconButton
              label={t("recipe.recipes.detail.actions.copyText")}
              icon={<Copy />}
              variant="scrim"
              onClick={() => void copy()}
            />
            <IconButton
              label={t("recipe.recipes.detail.actions.print")}
              icon={<Printer />}
              variant="scrim"
              onClick={() => window.print()}
            />
          </>
        }
      >
        <RecipeFacts recipe={recipe} />
        {recipe.description ? (
          <p className="max-w-prose text-control leading-relaxed text-pretty">{recipe.description}</p>
        ) : null}
        {wide && recipe.steps.length > 0 ? (
          <div data-print="hide" className="mt-2">
            <Button size="lg" onClick={() => reader.setCooking(true)} leftIcon={<ChefHat className="size-5.5" />}>
              {t("recipe.recipes.detail.cookModeAction")}
            </Button>
          </div>
        ) : null}
      </RecipeHero>
      <RecipeBody recipe={recipe} reader={reader} />
    </article>
  );
}
