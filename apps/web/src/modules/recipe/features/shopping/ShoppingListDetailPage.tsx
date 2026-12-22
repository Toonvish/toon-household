/**
 * ShoppingListDetailPage: the screen you actually hold in a supermarket.
 *
 * Design rules this screen follows, in priority order:
 *
 *  1. **One-handed and offline.** Every line is a card with a large check circle under the thumb, and every edit works
 *     with no signal: the mutations are queued and replayed (features/shopping/lib/offline.ts), so this screen never
 *     disables itself for being offline the way the rest of the app does.
 *  2. **Checked items LEAVE the list**, so it only ever shows what is still missing, AND write a
 *     `shopping_bought_items` row that draws "Heute gekauft" below: a log, not a flag, so undoing one folds its amount
 *     back onto the list rather than clearing a bit. They also come back as one-tap chips under "Häufig gekauft".
 *  3. **No optimistic flicker.** Adding merges locally with the same algebra the server uses, so "200 g Mehl" onto an
 *     existing 200 g line reads 400 g immediately and does not jump when the response lands.
 *  4. One column, and from `lg` a second one for what surrounds the list: the frequent items, the recipes on it, the
 *     loyalty cards. A phone leaves out the last two (the overview has the cards, a recipe adds itself).
 *
 * `useCanMutate()` is deliberately NOT used here: it reports false when offline, which is the opposite of what this
 * feature needs. Its OTHER half is used, though: `useEmailVerificationBlock()` is the one condition under which this
 * screen does go read-only, because the server answers 403 to an unconfirmed account's writes and a queued mutation that
 * can never succeed would just fail again on every reconnect. `Gekauftes leeren`, the catalog hide/unhide toggle and
 * `Entfernen` (recipes) are ADDITIONALLY gated on `isOnline` (R28): plain online writes.
 */
import { useMemo, useState } from "react";
import { ArrowDownAZ, ArrowDownUp, CheckCheck, Clock, MailWarning, Share2, Trash2, WifiOff } from "lucide-react";
import { useIsMutating } from "@tanstack/react-query";
import {
  foldText,
  formatQuantity,
  formatShoppingAmount,
  type ShoppingBoughtItem,
  type ShoppingItem,
} from "@toon/shared";
import {
  ActionMenu,
  type ActionMenuItem,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Skeleton,
  useToast,
} from "@/components/ui";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useT } from "@/lib/i18n";
import { useActiveHousehold, useEmailVerificationBlock, useSession } from "@/lib/session";
import { useIsWideViewport } from "@/lib/viewport";
import { shareOrCopy, useRouteParam } from "@/modules/recipe/features/recipes";
import { CardsCard } from "@/modules/recipe/features/cards/components/CardsCard";
import { boughtToday } from "@/modules/recipe/lib/bought-today";
import { AddItemBar } from "./components/AddItemBar";
import { BoughtSection } from "./components/BoughtSection";
import { EditItemDialog } from "./components/EditItemDialog";
import { FrequentlyUsed } from "./components/FrequentlyUsed";
import { ItemDetailDialog } from "./components/ItemDetailDialog";
import { ListRecipesPanel } from "./components/ListRecipesPanel";
import { ListSwitcher } from "./components/ListSwitcher";
import { ShoppingItemRow } from "./components/ShoppingItemRow";
import {
  useAddShoppingItems,
  useAddShoppingSuggestion,
  useCheckShoppingItem,
  useClearShoppingList,
  useRemoveShoppingItem,
  useShoppingList,
  useShoppingLists,
  useUndoBoughtItem,
  useUpdateShoppingItem,
} from "./lib/queries";
import { orderShoppingListsForOverview } from "./lib/target";

type SortOption = "position" | "newest" | "alpha";

const SORT_ITEMS = [
  { value: "position", labelKey: "recipe.shopping.detail.sort.position", icon: <ArrowDownUp /> },
  { value: "newest", labelKey: "recipe.shopping.detail.sort.newest", icon: <Clock /> },
  { value: "alpha", labelKey: "recipe.shopping.detail.sort.alpha", icon: <ArrowDownAZ /> },
] as const;

/** R32: three client-side options over the already-loaded array, default unchanged. */
function sortItems(items: ShoppingItem[], sort: SortOption): ShoppingItem[] {
  if (sort === "newest") return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "alpha") {
    return [...items].sort((a, b) => foldText(a.name).localeCompare(foldText(b.name)) || a.name.localeCompare(b.name));
  }
  return items; // "position" — today's server order, the default.
}

export default function ShoppingListDetailPage() {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { isOnline } = useSession();
  const unverified = useEmailVerificationBlock();
  const canMutate = unverified === undefined;
  const listId = useRouteParam("listId") ?? "";
  const toast = useToast();
  const wide = useIsWideViewport();

  const list = useShoppingList(householdId, listId);
  const lists = useShoppingLists(householdId);
  const add = useAddShoppingItems(householdId ?? "", listId);
  const check = useCheckShoppingItem(householdId ?? "", listId);
  const remove = useRemoveShoppingItem(householdId ?? "", listId);
  const update = useUpdateShoppingItem(householdId ?? "", listId);
  const clear = useClearShoppingList(householdId ?? "", listId);
  const undo = useUndoBoughtItem(householdId ?? "", listId);
  const suggestion = useAddShoppingSuggestion(householdId ?? "", listId);

  const [sort, setSort] = useState<SortOption>("position");
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  /**
   * The line whose details are open. Held as an ID and looked up again on every render, so the sheet follows a merge and
   * closes itself when the line leaves the list.
   */
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [boughtDetail, setBoughtDetail] = useState<ShoppingBoughtItem | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  /** How many writes are still waiting to reach the server. */
  const queued = useIsMutating({ mutationKey: ["toon", "recipe", "shopping"] });

  const detail = list.data;
  const items = detail?.items ?? [];
  // The payload's `bought` is everything past the watermark, possibly several days;
  // "Heute gekauft" shows today's only (older rows live in the history).
  const bought = useMemo(() => boughtToday(detail?.bought ?? []), [detail?.bought]);
  const sortedItems = useMemo(() => sortItems(items, sort), [items, sort]);
  const detailsItem = items.find((item) => item.id === detailsId) ?? null;

  async function share() {
    if (!detail) return;
    const lines = items
      .map((item) => [formatShoppingAmount(item, formatQuantity), item.name].filter(Boolean).join(" "))
      .join("\n");
    const result = await shareOrCopy({ title: detail.list.name, text: [detail.list.name, "", lines].join("\n") });
    if (result === "copied") toast.success(t("recipe.shopping.detail.shareCopiedToast"));
    else if (result === "unavailable") toast.error(t("recipe.shopping.detail.shareUnavailableToast"));
  }

  if (list.isPending && !detail) {
    return (
      <div className="flex flex-col gap-3">
        <ScreenHeader />
        <Skeleton className="h-8 w-48" />
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-17 rounded-card!" />
        ))}
      </div>
    );
  }

  // A hard error with nothing cached. With a cached copy the list renders instead: it
  // is exactly the "no signal in the shop" case this screen exists for.
  if (list.isError && !detail) {
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader />
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </div>
    );
  }
  if (!detail) return null;

  const banner =
    unverified !== undefined ? (
      <p className="flex items-center gap-2 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning-soft-fg">
        <MailWarning aria-hidden="true" className="size-4 shrink-0" />
        {unverified}
      </p>
    ) : !isOnline ? (
      <p className="flex items-center gap-2 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning-soft-fg">
        <WifiOff aria-hidden="true" className="size-4 shrink-0" />
        {t("recipe.shopping.detail.offlineBanner")}
      </p>
    ) : null;

  const toBuySection =
    items.length === 0 ? (
      <EmptyState
        icon={<CheckCheck />}
        title={t("recipe.shopping.detail.empty.title")}
        description={
          detail.catalog.length > 0
            ? t("recipe.shopping.detail.empty.descriptionWithCatalog")
            : t("recipe.shopping.detail.empty.description")
        }
      />
    ) : (
      <>
        <ul className="flex flex-col gap-2">
          {sortedItems.map((item) => (
            <ShoppingItemRow
              key={item.id}
              item={item}
              canMutate={canMutate}
              onCheck={check.check}
              onOpenDetails={(target) => setDetailsId(target.id)}
            />
          ))}
        </ul>
        {/* On a phone nothing on the row advertises the press-and-hold. */}
        <p className="text-xs text-fg-muted sm:hidden">{t("recipe.shopping.item.longPressHint")}</p>
      </>
    );

  const menuItems: Array<ActionMenuItem | false> = [
    ...SORT_ITEMS.map((option) => ({
      label: t(option.labelKey),
      icon: option.icon,
      current: sort === option.value,
      onSelect: () => setSort(option.value),
    })),
    items.length > 0 &&
      canMutate && {
        label: t("recipe.shopping.detail.clearList"),
        icon: <Trash2 />,
        variant: "danger",
        onSelect: () => setClearOpen(true),
      },
  ];

  const listColumn = (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0">
          <ListSwitcher
            householdId={householdId ?? ""}
            current={detail.list}
            lists={orderShoppingListsForOverview(householdId ?? "", lists.data ?? [])}
          />
        </h2>
        <p className="shrink-0 text-control font-semibold text-fg-muted">
          {t("recipe.shopping.detail.openCount", { count: items.length })}
        </p>
      </div>
      {queued > 0 ? (
        <p className="flex items-center gap-1.5 text-sm text-warning-soft-fg">
          <WifiOff aria-hidden="true" className="size-4" />
          {t("recipe.shopping.detail.queuedCount", { count: queued })}
        </p>
      ) : null}
      {banner}
      {toBuySection}
      <BoughtSection
        entries={bought}
        householdId={householdId ?? ""}
        listId={listId}
        canMutate={canMutate}
        isOnline={isOnline}
        onOpenDetail={setBoughtDetail}
      />
    </>
  );

  const frequentlyUsed = (
    <FrequentlyUsed
      householdId={householdId ?? ""}
      listId={listId}
      catalog={detail.catalog}
      canMutate={canMutate}
      isOnline={isOnline}
      onAdd={(entry) => suggestion.addSuggestion(entry.id, entry.name)}
    />
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        actions={
          <>
            <IconButton label={t("recipe.shopping.detail.share")} icon={<Share2 />} onClick={() => void share()} />
            <ActionMenu
              label={t("recipe.shopping.lists.cardMenuLabel", { name: detail.list.name })}
              title={detail.list.name}
              triggerVariant="ghost"
              items={menuItems}
            />
          </>
        }
      />

      <div className="grid flex-1 grid-cols-1 gap-8 sm:grid-cols-[minmax(0,1fr)_15rem] sm:gap-6 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-3">
          {listColumn}
          {wide ? null : <div className="pt-4">{frequentlyUsed}</div>}
          <div className="flex-1" />
          {/* The last thing of the column, so it floats above the dock while the list scrolls under it. */}
          <div className="bar-fade sticky bottom-tabbar z-20 -mx-1 pt-3 [--gutter:0.75rem]">
            <AddItemBar onAdd={(newItems) => add.add(newItems)} disabled={!canMutate} />
          </div>
        </div>
        {wide ? (
          <aside className="flex min-w-0 flex-col gap-8">
            {frequentlyUsed}
            <ListRecipesPanel
              householdId={householdId ?? ""}
              listId={listId}
              list={detail.list}
              recipes={detail.recipes}
              canMutate={canMutate}
              isOnline={isOnline}
            />
            <CardsCard />
          </aside>
        ) : null}
      </div>

      <ItemDetailDialog
        item={detailsItem}
        boughtItem={boughtDetail}
        canMutate={canMutate}
        onClose={() => {
          setDetailsId(null);
          setBoughtDetail(null);
        }}
        onCheck={check.check}
        onEdit={setEditing}
        onRemove={remove.remove}
        onUndo={(boughtId) => undo.undo(boughtId)}
      />

      <EditItemDialog item={editing} siblings={items} onClose={() => setEditing(null)} onSave={update.update} />

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title={t("recipe.shopping.clear.title")}
        description={t("recipe.shopping.clear.description", {
          itemCount: t("recipe.shopping.list.itemCount", { count: items.length }),
          sectionName: t("recipe.shopping.frequentlyUsed.heading"),
        })}
        confirmLabel={t("recipe.shopping.action.clear")}
        destructive
        onConfirm={() => {
          clear.clear();
        }}
      />
    </div>
  );
}
