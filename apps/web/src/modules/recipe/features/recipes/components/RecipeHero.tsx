/**
 * RecipeHero: the top of the recipe detail. The photo reaches the physical top edge and the band sheet with the title
 * slides over it; from `lg` the two stand side by side. It replaces `ScreenHeader` on this one screen, so its round
 * controls clear the status bar themselves (`--inset-top`).
 *
 * `.recipe-hero` is print.css's handle: on paper the band is plain black text above the photo.
 */
import type { ReactNode } from "react";
import { ArrowLeft, UtensilsCrossed } from "lucide-react";
import type { Tag } from "@toon/shared";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { CourseEyebrow } from "./CourseEyebrow";

export interface RecipeHeroProps {
  title: string;
  /** Already resolved through `mediaUrl()`; undefined when the recipe has no image. */
  image: string | undefined;
  imageAlt: string;
  tags: ReadonlyArray<Pick<Tag, "name" | "kind">>;
  /** Round `scrim` buttons over the photo's right corner. */
  actions: ReactNode;
  /** Without the way back to the library: the page behind a share link. */
  standalone?: boolean;
  /** Under the title: the facts row, the description, on a tablet the main buttons. */
  children: ReactNode;
}

export function RecipeHero({ title, image, imageAlt, tags, actions, standalone = false, children }: RecipeHeroProps) {
  const t = useT();
  const corner = "absolute top-[calc(var(--inset-top)+0.75rem)] z-10 flex gap-2";
  return (
    <div className="recipe-hero bleed-gutter relative flex flex-col lg:min-h-88 lg:flex-row-reverse lg:overflow-hidden lg:rounded-b-sheet lg:bg-band">
      <div
        className={cn(
          "relative w-full bg-tone-soft text-tone-soft-fg lg:h-auto lg:w-[46%] print:h-auto",
          image ? "h-[min(22.5rem,46vh)] sm:h-[min(30rem,44vh)]" : "h-44 sm:h-56 print:hidden",
        )}
      >
        {image ? (
          <img
            src={image}
            alt={imageAlt}
            className="absolute inset-0 size-full object-cover lg:rounded-bl-sheet print:static print:h-auto"
          />
        ) : (
          <UtensilsCrossed aria-hidden="true" className="absolute inset-0 m-auto size-14" />
        )}
      </div>

      <div className="relative -mt-8 flex min-w-0 flex-1 flex-col gap-3 rounded-t-sheet bg-band px-gutter pt-6 pb-13 text-band-fg [--well:var(--band-chip)] sm:pt-7 lg:mt-0 lg:justify-end lg:rounded-none lg:pt-20 lg:pb-7 print:mt-0 print:px-0 print:pt-4 print:pb-0">
        <div className="flex flex-col gap-1">
          <CourseEyebrow tags={tags} />
          <h1 className="font-display text-display-xl font-bold break-words hyphens-auto sm:text-display-2xl">
            {title}
          </h1>
        </div>
        {children}
      </div>

      {standalone ? null : (
        <div data-print="hide" className={cn(corner, "left-3")}>
          <AppLink
            to="/recipe"
            aria-label={t("recipe.recipes.detail.backAriaLabel")}
            title={t("recipe.recipes.detail.backAriaLabel")}
            className={iconButtonClasses({ variant: "scrim" })}
          >
            <ArrowLeft aria-hidden="true" />
          </AppLink>
        </div>
      )}
      <div data-print="hide" className={cn(corner, "right-3")}>
        {actions}
      </div>
    </div>
  );
}
