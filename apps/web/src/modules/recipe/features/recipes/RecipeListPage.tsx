/**
 * RecipeListPage: the module's first section, the household's recipes as a wall of photos.
 *
 * Search and the full filter sheet are two icon buttons in the header band; the chip row below it holds the filters used
 * most. All filters live in the URL (see lib/url-filters.ts), so a filtered view can be shared and the back button
 * restores it. New recipes come from the shell's "+" (the manifest's `createActions`), so there is no second one here.
 */
import { useState } from "react";
import { ChefHat, Plus, ScanText, Search, SlidersHorizontal, X } from "lucide-react";
import { Button, EmptyState, ErrorState, IconButton, Input, Spinner, buttonClasses } from "@/components/ui";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useT } from "@/lib/i18n";
import { useEmailVerificationBlock, useRequiredHouseholdId } from "@/lib/session";
import { useTags } from "@/modules/recipe/features/tags/lib/queries";
import { useCollections } from "@/modules/recipe/features/collections/lib/queries";
import { AppLink } from "@/lib/nav";
import { flattenPages, totalCount, useHouseholdRecipeCount, useRecipeList } from "./lib/queries";
import { DEFAULT_SORT, useUrlRecipeFilters } from "./lib/url-filters";
import { LibraryFilterChips } from "./components/LibraryFilterChips";
import { countActiveFilters } from "./components/RecipeFilterFields";
import { RecipeFilterSheet } from "./components/RecipeFilterSheet";
import { RecipePhotoGrid, RecipePhotoGridSkeleton } from "./components/RecipePhotoGrid";

export default function RecipeListPage() {
  const t = useT();
  // Non-null: this screen only ever renders below the layout route's <RequireActiveHousehold>.
  const householdId = useRequiredHouseholdId();
  /** False while an unconfirmed e-mail address holds the account read-only. */
  const canCreate = useEmailVerificationBlock() === undefined;
  const { searchText, setSearchText, filters, setFilters, effectiveFilters, hasFilters, reset } =
    useUrlRecipeFilters("/recipe");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searching = searchOpen || searchText.length > 0;

  const list = useRecipeList(householdId, effectiveFilters);
  const tags = useTags(householdId);
  const collections = useCollections(householdId);
  const recipeCount = useHouseholdRecipeCount(householdId);

  const recipes = flattenPages(list.data);
  const total = totalCount(list.data);
  const activeFilterCount = countActiveFilters(filters);
  const reordered = filters.sort !== undefined && filters.sort !== DEFAULT_SORT;
  const sortedByCooked = filters.sort === "lastCooked";
  // Never "0 Rezepte durchsuchen" while the first page is still in flight.
  const searchPlaceholder = list.isSuccess ? t("recipe.recipes.list.searchPlaceholder", { count: total }) : undefined;

  function toggleSearch() {
    if (searching) {
      setSearchText("");
      setSearchOpen(false);
    } else {
      setSearchOpen(true);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        meta={recipeCount}
        actions={
          <>
            <IconButton
              label={searching ? t("recipe.recipes.list.closeSearch") : t("recipe.recipes.filters.searchAriaLabel")}
              icon={searching ? <X /> : <Search />}
              aria-expanded={searching}
              onClick={toggleSearch}
            />
            <IconButton
              label={
                activeFilterCount > 0
                  ? t("recipe.recipes.list.filterActionWithCount", { count: activeFilterCount })
                  : t("recipe.recipes.list.filterAction")
              }
              icon={
                <span className="relative">
                  <SlidersHorizontal aria-hidden="true" />
                  {activeFilterCount > 0 ? (
                    <span className="absolute -top-2.5 -right-2.5 grid size-4.5 place-items-center rounded-full bg-brand text-micro font-bold text-brand-fg">
                      {activeFilterCount}
                    </span>
                  ) : null}
                </span>
              }
              onClick={() => setFilterSheetOpen(true)}
            />
          </>
        }
      >
        {searching ? (
          <Input
            type="search"
            leftIcon={<Search />}
            aria-label={t("recipe.recipes.filters.searchAriaLabel")}
            // Mounted by the tap on the magnifier, so the focus is the point of that tap.
            autoFocus={searchOpen}
            enterKeyHint="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder={searchPlaceholder}
          />
        ) : null}
      </ScreenHeader>

      <LibraryFilterChips
        filters={filters}
        onFiltersChange={setFilters}
        tags={tags.data ?? []}
        filtered={hasFilters || reordered}
        onReset={() => {
          setSearchOpen(false);
          setSearchText("");
          setFilters({});
        }}
      />

      {list.isPending ? (
        <RecipePhotoGridSkeleton />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : recipes.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<ChefHat />}
            title={t("recipe.recipes.list.empty.filtered.title")}
            description={t("recipe.recipes.list.empty.filtered.description")}
            action={
              <Button variant="secondary" onClick={reset} fullWidth>
                {t("recipe.recipes.filters.reset")}
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<ChefHat />}
            title={t("recipe.recipes.list.empty.none.title")}
            description={t("recipe.recipes.list.empty.none.description")}
            // Hidden, not disabled, while the address is unconfirmed: a link has no disabled state, and the shell's
            // banner explains the absence.
            action={
              canCreate ? (
                <AppLink to="/recipe/recipes/new" className={buttonClasses({ variant: "primary", fullWidth: true })}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t("recipe.recipes.list.empty.createAction")}
                </AppLink>
              ) : undefined
            }
            secondaryAction={
              canCreate ? (
                <AppLink to="/recipe/import" className={buttonClasses({ variant: "ghost" })}>
                  <ScanText aria-hidden="true" className="size-4" />
                  {t("recipe.recipes.list.empty.importAction")}
                </AppLink>
              ) : undefined
            }
          />
        )
      ) : (
        <>
          <RecipePhotoGrid recipes={recipes} showLastCooked={sortedByCooked} />

          {/* The band shows the household's total; this line says how far the wall goes while it shows less than that. */}
          <p
            aria-live="polite"
            className={hasFilters || list.hasNextPage ? "text-center text-sm text-fg-muted" : "sr-only"}
          >
            {t("recipe.recipes.list.resultsCount", { shown: recipes.length, count: total })}
          </p>

          {list.hasNextPage ? (
            <Button
              variant="secondary"
              onClick={() => void list.fetchNextPage()}
              loading={list.isFetchingNextPage}
              fullWidth
              className="sm:mx-auto sm:w-64"
            >
              {t("recipe.recipes.list.loadMore")}
            </Button>
          ) : null}

          {list.isFetching && !list.isFetchingNextPage ? (
            <div className="flex justify-center">
              <Spinner label={t("recipe.recipes.list.refreshing")} />
            </div>
          ) : null}
        </>
      )}

      <RecipeFilterSheet
        open={filterSheetOpen}
        onOpenChange={setFilterSheetOpen}
        filters={filters}
        onFiltersChange={setFilters}
        tags={tags.data ?? []}
        tagsLoading={tags.isPending}
        collections={collections.data ?? []}
        total={list.isSuccess ? total : undefined}
        isFetching={list.isFetching}
      />
    </div>
  );
}

/** Named export as well, for the feature barrel; the router imports the default. */
export { RecipeListPage };
