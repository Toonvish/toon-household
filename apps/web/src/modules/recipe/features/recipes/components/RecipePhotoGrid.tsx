/**
 * RecipePhotoGrid: the library's staggered photo wall, two columns on a phone, three on a portrait tablet, four from
 * `lg`. The recipes are dealt out row by row, so the sort order reads across; the photos alternate between a tall and a
 * wide crop, which is what staggers the rows.
 *
 * Real columns (one flex box each) instead of CSS multi-column: "Mehr laden" appends, and multi-column would rebalance
 * and move every photo the reader has already seen. The column count is read in JS for the same reason.
 *
 * Title and tag names are CONTENT and never go through `t()`.
 */
import { UtensilsCrossed } from "lucide-react";
import type { RecipeListItem } from "@toon/shared";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useMediaQuery } from "@/lib/viewport";
import { Skeleton } from "@/components/ui";
import { thumbnailUrl } from "@/modules/recipe/lib/api";
import { formatRelativeShort } from "@/modules/recipe/lib/format";
import { optionalMinutes } from "../lib/format";

function useColumnCount(): number {
  const four = useMediaQuery("(min-width: 64rem)");
  const three = useMediaQuery("(min-width: 40rem)");
  return four ? 4 : three ? 3 : 2;
}

/** Deals `items` out to `count` columns, row by row. */
function deal<T>(items: readonly T[], count: number): T[][] {
  const columns: T[][] = Array.from({ length: count }, () => []);
  items.forEach((item, index) => columns[index % count]!.push(item));
  return columns;
}

/** Tall and wide alternate down a column, and neighbouring columns start with the other one. */
const cropOf = (column: number, row: number) => ((column + row) % 2 === 0 ? "aspect-4/5" : "aspect-4/3");

export function RecipePhotoGrid({
  recipes,
  showLastCooked = false,
}: {
  recipes: readonly RecipeListItem[];
  /** "Gekocht vor 3 Tagen" instead of the duration, while the list is sorted by it. */
  showLastCooked?: boolean;
}) {
  const columns = deal(recipes, useColumnCount());
  return (
    <div role="list" className="flex items-start gap-3 sm:gap-4">
      {columns.map((column, columnIndex) => (
        <div key={columnIndex} role="presentation" className="flex min-w-0 flex-1 flex-col gap-4 sm:gap-5">
          {column.map((recipe, row) => (
            <div key={recipe.id} role="listitem">
              <RecipePhotoTile recipe={recipe} crop={cropOf(columnIndex, row)} showLastCooked={showLastCooked} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function RecipePhotoTile({
  recipe,
  crop,
  showLastCooked,
}: {
  recipe: RecipeListItem;
  crop: string;
  showLastCooked: boolean;
}) {
  const t = useT();
  const image = thumbnailUrl(recipe);
  const time = optionalMinutes(recipe.totalMinutes ?? recipe.cookMinutes ?? recipe.prepMinutes);
  const meta =
    showLastCooked && recipe.lastCookedAt
      ? t("recipe.recipes.list.cookedRelative", { relative: formatRelativeShort(recipe.lastCookedAt) })
      : time;

  return (
    <AppLink
      to="/recipe/recipes/$recipeId"
      params={{ recipeId: recipe.id }}
      className="block rounded-block text-fg transition-transform duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {image ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn("w-full rounded-block bg-surface object-cover", crop)}
        />
      ) : (
        <span
          className={cn("grid w-full place-items-center rounded-block bg-tone-soft text-tone-soft-fg", crop)}
          aria-hidden="true"
        >
          <UtensilsCrossed className="size-10" />
        </span>
      )}
      <span className="flex flex-col px-1 pt-2.5">
        <span className="text-item font-bold break-words hyphens-auto">{recipe.title}</span>
        {meta ? <span className="mt-0.5 text-sm text-fg-muted">{meta}</span> : null}
      </span>
    </AppLink>
  );
}

export function RecipePhotoGridSkeleton() {
  const t = useT();
  const count = useColumnCount();
  return (
    <div
      className="flex items-start gap-3 sm:gap-4"
      aria-busy="true"
      aria-label={t("common.skeletonList.loadingRecipes")}
    >
      {Array.from({ length: count }, (_, column) => (
        <div key={column} className="flex min-w-0 flex-1 flex-col gap-4 sm:gap-5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex flex-col gap-2.5">
              <div
                aria-hidden="true"
                className={cn("animate-skeleton rounded-block bg-skeleton", cropOf(column, row))}
              />
              <Skeleton className="ml-1 w-3/4" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
