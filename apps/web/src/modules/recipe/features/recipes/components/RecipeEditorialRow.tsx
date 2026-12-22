/**
 * RecipeEditorialRow: the ONE list row of a recipe, a square photo beside title and meta, used by the collection detail,
 * its add dialog, the plan's recipe picker and the shopping list's recipe panel. The library itself is a photo wall
 * (`RecipePhotoGrid`).
 *
 * The description shows from `sm` (`useIsWideViewport`). The title is never clamped or truncated: which dish it is has
 * to be readable.
 */
import type { ReactNode } from "react";
import { UtensilsCrossed } from "lucide-react";
import { recipeEyebrow, type RecipeListItem } from "@toon/shared";
import { cn } from "@/lib/cn";
import { thumbnailUrl } from "@/modules/recipe/lib/api";
import { useIsWideViewport } from "@/lib/viewport";
import { AppLink } from "@/lib/nav";
import { optionalMinutes, optionalServings } from "../lib/format";

export interface RecipeEditorialRowProps {
  recipe: RecipeListItem;
  className?: string;
  /**
   * Renders the row as a `<button>` that calls `onSelect` instead of a link: the plan's picker selects a recipe rather
   * than leaving the dialog. The two props move together.
   */
  as?: "button";
  onSelect?: () => void;
  /** An extra muted line under the meta: the plan picker's "Zuletzt geplant". */
  note?: ReactNode;
}

const rowClassName = cn(
  "grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-3.5 rounded-xl py-2 text-left text-fg",
  "transition-transform duration-150 active:scale-[0.99]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
);

function Thumbnail({ recipe }: { recipe: RecipeListItem }) {
  const image = thumbnailUrl(recipe);
  if (image) {
    return (
      <img
        src={image}
        alt=""
        loading="lazy"
        decoding="async"
        className="aspect-square w-full rounded-xl bg-well object-cover"
      />
    );
  }
  return (
    <span className="grid aspect-square w-full place-items-center rounded-xl bg-tone-soft text-tone-soft-fg">
      <UtensilsCrossed aria-hidden="true" className="size-6" />
    </span>
  );
}

function RowBody({ recipe, wide, note }: { recipe: RecipeListItem; wide: boolean; note?: ReactNode }) {
  const time = optionalMinutes(recipe.totalMinutes ?? recipe.cookMinutes ?? recipe.prepMinutes);
  const servings = optionalServings(recipe.servingsAmount, recipe.servingsUnit);
  // The course name is CONTENT, verbatim.
  const meta = [recipeEyebrow(recipe.tags).course, time, servings].filter(Boolean).join(", ");

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <h3 className="text-item font-bold break-words hyphens-auto">{recipe.title}</h3>
      {meta ? <p className="text-sm text-fg-muted">{meta}</p> : null}
      {wide && recipe.description ? <p className="line-clamp-2 text-sm text-fg-subtle">{recipe.description}</p> : null}
      {note ? <p className="text-sm text-fg-subtle">{note}</p> : null}
    </div>
  );
}

export function RecipeEditorialRow({ recipe, className, as, onSelect, note }: RecipeEditorialRowProps) {
  const wide = useIsWideViewport();
  const children: ReactNode = (
    <>
      <Thumbnail recipe={recipe} />
      <RowBody recipe={recipe} wide={wide} note={note} />
    </>
  );

  if (as === "button") {
    return (
      <button type="button" onClick={onSelect} className={cn(rowClassName, "w-full", className)}>
        {children}
      </button>
    );
  }

  return (
    <AppLink to="/recipe/recipes/$recipeId" params={{ recipeId: recipe.id }} className={cn(rowClassName, className)}>
      {children}
    </AppLink>
  );
}
