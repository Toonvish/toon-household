/**
 * RecipeFilterFields: every recipe filter there is, the body of `RecipeFilterSheet`. The library's chip row
 * (`LibraryFilterChips`) is a shortcut into the same URL filters. A new filter gets its field here, not a screen.
 *
 * The household's tags split into two sections by `kind`: the courses (single-select, see `lib/tag-filter.ts`) and the
 * free tags. Both write the SAME `tagIds` filter. The headings are INTERFACE; course and tag NAMES are CONTENT and never
 * go through `t()`. The counts are the tag listing's own (household-wide), not recomputed per filter state.
 */
import { useState } from "react";
import { ChevronDown, FilterX } from "lucide-react";
import type { Collection, Difficulty, RecipeSort, Tag } from "@toon/shared";
import { cn } from "@/lib/cn";
import { Badge, Button, Chip, Select, Skeleton } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { TagFilterButton } from "@/modules/recipe/features/tags/components/TagChip";
import { AppLink } from "@/lib/nav";
import { DIFFICULTY_LABEL_KEYS } from "../lib/difficultyLabels";
import { SORT_LABELS } from "../lib/format";
import type { RecipeListFilters } from "../lib/queries";
import { toggleTagFilter } from "../lib/tag-filter";

export interface RecipeFilterFieldsProps {
  filters: RecipeListFilters;
  onFiltersChange: (filters: RecipeListFilters) => void;
  tags: readonly Tag[];
  tagsLoading?: boolean;
  collections: readonly Collection[];
  /** Number of matches, announced politely. */
  total?: number;
  isFetching?: boolean;
}

/** A course is one more entry in `tagIds`, so it counts itself. */
export function countActiveFilters(filters: RecipeListFilters): number {
  let count = 0;
  if (filters.tagIds && filters.tagIds.length > 0) count += filters.tagIds.length;
  if (filters.collectionId) count += 1;
  if (filters.maxMinutes !== undefined) count += 1;
  if (filters.difficulty) count += 1;
  return count;
}

export function RecipeFilterFields({
  filters,
  onFiltersChange,
  tags,
  tagsLoading = false,
  collections,
  total,
  isFetching = false,
}: RecipeFilterFieldsProps) {
  const t = useT();
  const courseTags = tags.filter((tag) => tag.kind === "course");
  const freeTags = tags.filter((tag) => tag.kind === "free");
  const courseTagIds = new Set(courseTags.map((tag) => tag.id));

  const selectedTagIds = filters.tagIds ?? [];
  const selectedCourseId = selectedTagIds.find((id) => courseTagIds.has(id));

  const secondaryActive =
    Boolean(filters.collectionId) || filters.maxMinutes !== undefined || Boolean(filters.difficulty);
  const [moreOpen, setMoreOpen] = useState(secondaryActive);

  const activeCount = countActiveFilters(filters);

  const toggle = (tag: Tag) => onFiltersChange({ ...filters, tagIds: toggleTagFilter(selectedTagIds, tag, tags) });

  function reset() {
    onFiltersChange({ sort: filters.sort });
  }

  const sortOptions = (Object.keys(SORT_LABELS) as RecipeSort[]).map((value) => ({
    value,
    label: t(SORT_LABELS[value]),
  }));

  const timeOptions = [
    { value: "", label: t("recipe.recipes.filters.maxDuration.any") },
    { value: "15", label: t("recipe.recipes.filters.maxDuration.upTo15") },
    { value: "30", label: t("recipe.recipes.filters.maxDuration.upTo30") },
    { value: "45", label: t("recipe.recipes.filters.maxDuration.upTo45") },
    { value: "60", label: t("recipe.recipes.filters.maxDuration.upTo60") },
    { value: "120", label: t("recipe.recipes.filters.maxDuration.upTo120") },
  ];

  const difficultyOptions = [
    { value: "", label: t("recipe.recipes.filters.difficulty.any") },
    { value: "einfach", label: t(DIFFICULTY_LABEL_KEYS.einfach) },
    { value: "mittel", label: t(DIFFICULTY_LABEL_KEYS.mittel) },
    { value: "schwer", label: t(DIFFICULTY_LABEL_KEYS.schwer) },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* `min-w-0` is load-bearing on both fieldsets: a <fieldset> carries the browser's own
          `min-inline-size: min-content` and would grow past a phone's width. */}
      <fieldset className="flex min-w-0 flex-col">
        <legend className="mb-2.5 font-display text-display-sm font-bold text-fg">
          {t("recipe.recipes.filters.courseLegend")}
        </legend>
        {tagsLoading ? (
          <ChipsSkeleton />
        ) : (
          <div className="flex min-w-0 flex-wrap gap-2">
            <Chip
              label={t("recipe.recipes.filters.courseAny")}
              selected={selectedCourseId === undefined}
              className="min-h-11!"
              onSelect={() =>
                onFiltersChange({ ...filters, tagIds: selectedTagIds.filter((id) => !courseTagIds.has(id)) })
              }
            />
            {courseTags.map((tag) => (
              <TagFilterButton
                key={tag.id}
                tag={tag}
                active={selectedCourseId === tag.id}
                onToggle={() => toggle(tag)}
              />
            ))}
          </div>
        )}
      </fieldset>

      <fieldset className="flex min-w-0 flex-col">
        <legend className="mb-2.5 font-display text-display-sm font-bold text-fg">
          {t("recipe.recipes.filters.tagsLegend")}
        </legend>
        {tagsLoading ? (
          <ChipsSkeleton />
        ) : freeTags.length === 0 ? (
          <p className="text-sm text-fg-muted">{t("recipe.recipes.filters.tagsEmpty")}</p>
        ) : (
          <div className="flex min-w-0 flex-wrap gap-2">
            {freeTags.map((tag) => (
              <TagFilterButton
                key={tag.id}
                tag={tag}
                active={selectedTagIds.includes(tag.id)}
                onToggle={() => toggle(tag)}
              />
            ))}
          </div>
        )}
        {selectedTagIds.filter((id) => !courseTagIds.has(id)).length > 1 ? (
          <p className="mt-2 text-sm text-fg-muted">{t("recipe.recipes.filters.tagsAllRequired")}</p>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setMoreOpen((value) => !value)}
          aria-expanded={moreOpen}
          aria-controls="recipe-filter-more"
          className="flex min-h-11 items-center justify-between gap-2 rounded-xl text-left font-display text-display-sm font-bold text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="flex items-center gap-1.5">
            {t("recipe.recipes.filters.moreFilters")}
            {secondaryActive ? (
              <Badge size="sm" variant="brand">
                {[filters.collectionId, filters.maxMinutes !== undefined, filters.difficulty].filter(Boolean).length}
              </Badge>
            ) : null}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("size-5 shrink-0 transition-transform", moreOpen && "rotate-180")}
          />
        </button>

        <div id="recipe-filter-more" hidden={!moreOpen} className="flex flex-col gap-3">
          <Select
            label={t("recipe.recipes.filters.sort.label")}
            options={sortOptions}
            value={filters.sort ?? "newest"}
            onChange={(event) => onFiltersChange({ ...filters, sort: event.target.value as RecipeSort })}
          />
          <Select
            label={t("recipe.recipes.filters.collection.label")}
            options={[
              { value: "", label: t("recipe.recipes.filters.collection.all") },
              ...collections.map((collection) => ({ value: collection.id, label: collection.name })),
            ]}
            value={filters.collectionId ?? ""}
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                collectionId: event.target.value === "" ? undefined : event.target.value,
              })
            }
          />
          <Select
            label={t("recipe.recipes.filters.maxDuration.label")}
            options={timeOptions}
            value={filters.maxMinutes === undefined ? "" : String(filters.maxMinutes)}
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                maxMinutes: event.target.value === "" ? undefined : Number.parseInt(event.target.value, 10),
              })
            }
          />
          <Select
            label={t("recipe.recipes.filters.difficulty.label")}
            options={difficultyOptions}
            value={filters.difficulty ?? ""}
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                difficulty: event.target.value === "" ? undefined : (event.target.value as Difficulty),
              })
            }
          />
        </div>
      </div>

      {/* Outside the disclosure: the sections have their own tabs, these are the short way while filtering. */}
      <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-brand-text">
        <AppLink to="/recipe/collections" className="flex min-h-11 items-center hover:underline">
          {t("recipe.recipes.filters.manageCollections")}
        </AppLink>
        <AppLink to="/recipe/tags" className="flex min-h-11 items-center hover:underline">
          {t("recipe.recipes.filters.manageTags")}
        </AppLink>
      </div>

      {typeof total === "number" || activeCount > 0 ? (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
          {typeof total === "number" ? (
            <p aria-live="polite" className={cn("text-sm", isFetching ? "text-fg-subtle" : "text-fg-muted")}>
              {t("recipe.recipes.filters.resultsCount", { count: total })}
            </p>
          ) : null}
          {activeCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={reset} leftIcon={<FilterX className="size-4" />}>
              {t("recipe.recipes.filters.reset")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ChipsSkeleton() {
  return (
    <div className="flex gap-2">
      <Skeleton className="h-10 w-24" rounded="full" />
      <Skeleton className="h-10 w-28" rounded="full" />
      <Skeleton className="h-10 w-20" rounded="full" />
    </div>
  );
}
