/**
 * LibraryFilterChips: the row under the library's header band with the filters a cook reaches for most, one tap each:
 * everything, quick, recently cooked, then the household's most used courses and tags. It is a shortcut into the SAME
 * URL filters as `RecipeFilterSheet`, which holds all of them.
 *
 * Tag names are CONTENT, verbatim, never `t()`. Courses stay single-select here too (`toggleTagFilter`).
 */
import type { Tag } from "@toon/shared";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import type { RecipeListFilters } from "../lib/queries";
import { toggleTagFilter } from "../lib/tag-filter";

/** More than this and the row is a list to search; the sheet has the rest. */
const MAX_TAG_CHIPS = 12;
const QUICK_MINUTES = 30;

export interface LibraryFilterChipsProps {
  filters: RecipeListFilters;
  onFiltersChange: (filters: RecipeListFilters) => void;
  tags: readonly Tag[];
  /** True when anything narrows or reorders the list: "Alle" is the way back. */
  filtered: boolean;
  onReset: () => void;
}

export function LibraryFilterChips({ filters, onFiltersChange, tags, filtered, onReset }: LibraryFilterChipsProps) {
  const t = useT();
  const selected = filters.tagIds ?? [];
  const byUse = [...tags].sort((a, b) => (b.recipeCount ?? 0) - (a.recipeCount ?? 0));
  // A tag chosen in the sheet joins the row, or an active filter would be invisible.
  const shown = byUse.filter(
    (tag, index) => selected.includes(tag.id) || (index < MAX_TAG_CHIPS && (tag.recipeCount ?? 0) > 0),
  );
  const quick = filters.maxMinutes === QUICK_MINUTES;
  const recent = filters.sort === "lastCooked";

  return (
    <div className="bleed-gutter">
      <ul className="no-scrollbar flex gap-2 overflow-x-auto px-3">
        <FilterChip label={t("recipe.recipes.list.filterAll")} active={!filtered} onSelect={onReset} />
        <FilterChip
          label={t("recipe.recipes.filters.maxDuration.upTo30")}
          active={quick}
          onSelect={() => onFiltersChange({ ...filters, maxMinutes: quick ? undefined : QUICK_MINUTES })}
        />
        <FilterChip
          label={t("recipe.recipes.list.recentlyCooked")}
          active={recent}
          onSelect={() => onFiltersChange({ ...filters, sort: recent ? "newest" : "lastCooked" })}
        />
        {shown.map((tag) => (
          <FilterChip
            key={tag.id}
            label={tag.name}
            active={selected.includes(tag.id)}
            onSelect={() => onFiltersChange({ ...filters, tagIds: toggleTagFilter(selected, tag, tags) })}
          />
        ))}
      </ul>
    </div>
  );
}

function FilterChip({ label, active, onSelect }: { label: string; active: boolean; onSelect: () => void }) {
  return (
    <li className="shrink-0">
      <button
        type="button"
        aria-pressed={active}
        onClick={onSelect}
        className={cn(
          "flex min-h-11 items-center rounded-full px-4.5 text-control font-semibold whitespace-nowrap transition-colors duration-150",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          active ? "bg-fg text-bg" : "bg-surface text-fg-body hover:bg-surface-2",
        )}
      >
        {label}
      </button>
    </li>
  );
}
