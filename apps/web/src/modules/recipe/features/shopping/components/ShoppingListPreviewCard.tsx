/**
 * ShoppingListPreviewCard: one list on the `/recipe/shopping` overview, its name, how far it is and the first names on it.
 *
 * Opening a list from here writes `storageKeys.lastShoppingListId`, the SAME signal the target-list resolution reads
 * everywhere else (this screen's own `WeekPlanPanel`, a recipe detail's "add all"): the list you last opened is the one a
 * one-tap "add" targets next, so this tap has to be the thing that updates it.
 */
import { Pencil, ShoppingBasket, Star, StarOff, Trash2 } from "lucide-react";
import { shoppingProgressPercent, type ShoppingList } from "@toon/shared";
import { ActionMenu, ProgressBar } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { storageKeys, writeStorage } from "@/lib/storage";
import { AppLink } from "@/lib/nav";

export interface ShoppingListPreviewCardProps {
  list: ShoppingList;
  householdId: string;
  /** Gates rename/delete, same rule as the page header's own "+ Neue Liste". */
  canManage: boolean;
  manageHint: string | undefined;
  onRename: (list: ShoppingList) => void;
  onDelete: (list: ShoppingList) => void;
  /** Makes the list the household's primary list, or clears it (`primary` false). */
  onSetPrimary: (list: ShoppingList, primary: boolean) => void;
}

export function ShoppingListPreviewCard({
  list,
  householdId,
  canManage,
  manageHint,
  onRename,
  onDelete,
  onSetPrimary,
}: ShoppingListPreviewCardProps) {
  const t = useT();
  const itemCount = list.itemCount ?? 0;
  const boughtCount = list.boughtCount ?? 0;
  const previewItems = list.previewItems ?? [];
  const percent = shoppingProgressPercent(itemCount, boughtCount);
  const hasProgress = itemCount + boughtCount > 0;
  const overflow = Math.max(0, itemCount - previewItems.length);
  const isPrimary = list.isPrimary === true;

  return (
    <div className="relative">
      <AppLink
        to="/recipe/shopping/$listId"
        params={{ listId: list.id }}
        onClick={() => writeStorage(storageKeys.lastShoppingListId, `${householdId}:${list.id}`)}
        className="flex flex-col gap-3.5 rounded-block bg-surface p-5 text-fg transition-transform duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex items-center gap-3.5 pr-10">
          <span className="grid size-12 shrink-0 place-items-center rounded-control bg-tone text-on-tone">
            <ShoppingBasket aria-hidden="true" className="size-6" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 truncate font-display text-display-md font-bold">{list.name}</span>
              {isPrimary ? (
                <Star
                  role="img"
                  aria-label={t("recipe.shopping.lists.primaryBadge")}
                  className="size-4.5 shrink-0 fill-current text-brand-text"
                />
              ) : null}
            </span>
            <span className="text-sm text-fg-muted">
              {t("recipe.shopping.lists.counts", { open: itemCount, bought: boughtCount })}
            </span>
          </span>
        </span>

        {hasProgress ? (
          <ProgressBar value={percent} label={t("recipe.shopping.lists.progressAriaLabel", { percent })} />
        ) : null}

        {itemCount > 0 && previewItems.length > 0 ? (
          <span className="text-sm text-fg-muted">
            {previewItems.map((item) => item.name).join(", ")}
            {overflow > 0 ? ` ${t("recipe.shopping.lists.previewMore", { count: overflow })}` : null}
          </span>
        ) : null}
      </AppLink>

      <div className="absolute top-5.5 right-2.5">
        <ActionMenu
          label={t("recipe.shopping.lists.cardMenuLabel", { name: list.name })}
          title={list.name}
          triggerVariant="ghost"
          items={[
            {
              label: t(isPrimary ? "recipe.shopping.lists.unsetPrimary" : "recipe.shopping.lists.makePrimary"),
              icon: isPrimary ? <StarOff /> : <Star />,
              disabled: !canManage,
              description: !canManage ? manageHint : undefined,
              onSelect: () => onSetPrimary(list, !isPrimary),
            },
            {
              label: t("recipe.shopping.lists.rename"),
              icon: <Pencil />,
              disabled: !canManage,
              description: !canManage ? manageHint : undefined,
              onSelect: () => onRename(list),
            },
            {
              label: t("recipe.shopping.lists.delete"),
              icon: <Trash2 />,
              variant: "danger",
              disabled: !canManage,
              description: !canManage ? manageHint : undefined,
              onSelect: () => onDelete(list),
            },
          ]}
        />
      </div>
    </div>
  );
}
