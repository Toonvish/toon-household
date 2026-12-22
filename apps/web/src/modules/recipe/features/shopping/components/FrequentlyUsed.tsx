/**
 * "Häufig gekauft": one-tap suggestions as chips, beside the open list on a tablet and below it on a phone.
 *
 * Hiding one is a long press or a right click (`Chip`'s `onContextMenu`: mobile browsers fire `contextmenu` for a
 * press-and-hold), never an `×` on each chip. A hidden entry keeps its `useCount`, so unhiding it does not reset its rank.
 *
 * Selection (which entries make the row) and display order (how they are sorted) are two different operations, done as
 * two calls (R8). `sortEntriesByFoldedName` runs again inside the "Alle {n} anzeigen" sheet, over the WHOLE catalog,
 * which is already in the detail payload: no fetch, and it works offline (R20). Only "Ausgeblendete anzeigen" INSIDE that
 * sheet reaches the network, and it is a toggle there, not a second sheet nested in the first.
 */
import { useState } from "react";
import { Plus } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  selectMostBoughtEntries,
  sortEntriesByFoldedName,
  type ShoppingCatalogEntry,
  type ShoppingListDetailResponse,
} from "@toon/shared";
import { Chip, ConfirmDialog, Dialog, Switch, useToast } from "@/components/ui";
import { setShoppingCatalogEntryHidden } from "@/modules/recipe/lib/api";
import { useT } from "@/lib/i18n";
import { catalogPageQuery, invalidate, queryKeys } from "@/modules/recipe/lib/queries";

export interface FrequentlyUsedProps {
  householdId: string;
  listId: string;
  /** `detail.catalog` — already excludes hidden entries, capped at `catalogSuggestions`. */
  catalog: ShoppingCatalogEntry[];
  onAdd: (entry: ShoppingCatalogEntry) => void;
  canMutate: boolean;
  /**
   * Gates hide/unhide only (R28): adding a suggestion is an ordinary queued item
   * write and works offline, while `PATCH …/catalog/:entryId` is an online-only
   * write with no outbox — so the long-press affordance is disabled without a
   * connection rather than opening a confirm whose request can only fail.
   */
  isOnline: boolean;
}

export function FrequentlyUsed({ householdId, listId, catalog, onAdd, canMutate, isOnline }: FrequentlyUsedProps) {
  const t = useT();
  const client = useQueryClient();
  const toast = useToast();
  const [showAllOpen, setShowAllOpen] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [hideTarget, setHideTarget] = useState<ShoppingCatalogEntry | null>(null);

  // Online-only and unpersisted (R20) — reached only from the toggle below.
  const hiddenPage = useQuery({
    ...catalogPageQuery(householdId, listId, { includeHidden: true, limit: 200 }),
    enabled: showAllOpen && showHidden,
  });
  const hiddenEntries = (hiddenPage.data?.items ?? []).filter((entry) => entry.hiddenAt !== null);

  function writeDetail(data: ShoppingListDetailResponse) {
    client.setQueryData(queryKeys.shoppingList(householdId, listId), data);
  }

  async function setHidden(entry: ShoppingCatalogEntry, hidden: boolean) {
    try {
      const data = await setShoppingCatalogEntryHidden(householdId, listId, entry.id, { hidden });
      writeDetail(data);
      if (hidden) {
        toast.success(t("recipe.shopping.frequentlyUsed.hiddenToast"));
      } else {
        toast.success(t("recipe.shopping.frequentlyUsed.unhiddenToast"));
        await invalidate.catalogPage(client, householdId, listId);
      }
    } catch (error) {
      toast.fromError(error);
    }
  }

  if (catalog.length === 0) return null;

  // STEP 1 (selection) then STEP 2 (display order) — two calls, never one `sortBy` (R8).
  const chips = sortEntriesByFoldedName(selectMostBoughtEntries(catalog));

  const canHide = canMutate && isOnline;

  const onContextMenuFor = (entry: ShoppingCatalogEntry) => (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (canHide) setHideTarget(entry);
  };

  const allSorted = sortEntriesByFoldedName(catalog);

  return (
    <section aria-labelledby="frequently-used-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="frequently-used-heading" className="font-display text-display-md font-bold text-fg">
          {t("recipe.shopping.frequentlyUsed.heading")}
        </h2>
        <button
          type="button"
          onClick={() => setShowAllOpen(true)}
          className="min-h-11 shrink-0 px-1 text-sm font-semibold text-brand-text"
        >
          {t("recipe.shopping.frequentlyUsed.showAll", { count: catalog.length })}
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {chips.map((entry) => (
          <li key={entry.id}>
            <Chip
              label={entry.name}
              leadingIcon={<Plus aria-hidden="true" className="size-4 text-fg-muted" />}
              disabled={!canMutate}
              className="min-h-11!"
              onSelect={() => onAdd(entry)}
              onContextMenu={onContextMenuFor(entry)}
            />
          </li>
        ))}
      </ul>
      {canHide ? <p className="text-sm text-fg-muted">{t("recipe.shopping.frequentlyUsed.hideHint")}</p> : null}

      <Dialog
        open={showAllOpen}
        onClose={() => setShowAllOpen(false)}
        title={t("recipe.shopping.frequentlyUsed.heading")}
        size="md"
      >
        <div className="flex flex-col gap-4">
          <Switch
            checked={showHidden}
            onChange={setShowHidden}
            label={t("recipe.shopping.frequentlyUsed.showHidden")}
          />
          <ul className="flex flex-wrap gap-2">
            {allSorted.map((entry) => (
              <li key={entry.id}>
                <Chip
                  label={entry.name}
                  leadingIcon={<Plus aria-hidden="true" className="size-4 text-fg-muted" />}
                  disabled={!canMutate}
                  className="min-h-11!"
                  onSelect={() => onAdd(entry)}
                  onContextMenu={onContextMenuFor(entry)}
                />
              </li>
            ))}
          </ul>
          {showHidden ? (
            hiddenEntries.length > 0 ? (
              <ul className="flex flex-col gap-1 border-t border-line pt-3">
                {hiddenEntries.map((entry) => (
                  <li key={entry.id} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                    <span className="truncate text-fg-muted">{entry.name}</span>
                    <button
                      type="button"
                      disabled={!canHide}
                      title={isOnline ? undefined : t("recipe.shopping.lists.offlineHint")}
                      onClick={() => void setHidden(entry, false)}
                      className="min-h-11 shrink-0 font-semibold text-brand-text disabled:pointer-events-none disabled:opacity-55"
                    >
                      {t("recipe.shopping.frequentlyUsed.unhide")}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={hideTarget !== null}
        onClose={() => setHideTarget(null)}
        title={t("recipe.shopping.frequentlyUsed.hideConfirm.title", { name: hideTarget?.name ?? "" })}
        description={t("recipe.shopping.frequentlyUsed.hideConfirm.description")}
        confirmLabel={t("recipe.shopping.frequentlyUsed.dismissTitle")}
        onConfirm={async () => {
          if (hideTarget) await setHidden(hideTarget, true);
        }}
      />
    </section>
  );
}
