/**
 * "Heute gekauft": the log rows a check-off writes, as struck chips under the open lines.
 *
 * RENDERS NOTHING AT ALL, heading included, without entries: a secondary section under a screen has no empty state.
 *
 * Tapping a chip opens the SAME `ItemDetailDialog` the open lines use, which is where "Zurück auf die Liste" lives
 * together with the merge hint. A `pending:` chip (the optimistic entry a check-off writes before the server confirms
 * one) is not interactive: it has no server id yet, so acting on it would 404 or duplicate the undo.
 *
 * "Gekauftes leeren" moves a per-list WATERMARK (`POST …/bought/clear`); the log itself is never deleted, so the
 * history keeps every row. That is why the copy is not destructive.
 */
import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ShoppingBoughtItem, ShoppingListDetailResponse } from "@toon/shared";
import { formatQuantity, formatShoppingAmount } from "@toon/shared";
import { Button, ConfirmDialog, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { clearBoughtSection } from "@/modules/recipe/lib/api";
import { useT } from "@/lib/i18n";
import { queryKeys } from "@/modules/recipe/lib/queries";
import { isPendingItemId } from "../lib/offline";

export interface BoughtSectionProps {
  entries: ShoppingBoughtItem[];
  householdId: string;
  listId: string;
  canMutate: boolean;
  /** Gates `Gekauftes leeren`, an online-only write, unlike undo (R28). */
  isOnline: boolean;
  onOpenDetail: (entry: ShoppingBoughtItem) => void;
}

function BoughtChip({ entry, onOpen }: { entry: ShoppingBoughtItem; onOpen: (entry: ShoppingBoughtItem) => void }) {
  const pending = isPendingItemId(entry.id);
  const amount = formatShoppingAmount(entry, formatQuantity);
  return (
    <li className="max-w-full min-w-0">
      <button
        type="button"
        disabled={pending}
        onClick={() => onOpen(entry)}
        className={cn(
          "flex min-h-11 max-w-full items-center gap-2 rounded-full bg-tone-soft px-4 text-control font-semibold text-tone-soft-fg",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          pending && "opacity-70",
        )}
      >
        <Check aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 truncate line-through">{entry.name}</span>
        {amount ? <span className="shrink-0 font-normal">{amount}</span> : null}
      </button>
    </li>
  );
}

export function BoughtSection({ entries, householdId, listId, canMutate, isOnline, onOpenDetail }: BoughtSectionProps) {
  const t = useT();
  const client = useQueryClient();
  const toast = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);

  if (entries.length === 0) return null;

  async function clear() {
    const data: ShoppingListDetailResponse = await clearBoughtSection(householdId, listId);
    client.setQueryData(queryKeys.shoppingList(householdId, listId), data);
    toast.success(t("recipe.shopping.bought.clearedToast"));
  }

  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3>
          <button
            type="button"
            aria-expanded={!collapsed}
            title={collapsed ? t("recipe.shopping.bought.expand") : t("recipe.shopping.bought.collapse")}
            onClick={() => setCollapsed((value) => !value)}
            className="flex min-h-11 items-center gap-1.5 rounded-full px-1 text-control font-semibold text-fg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            {t("recipe.shopping.bought.headingWithCount", { count: entries.length })}
            <ChevronDown
              aria-hidden="true"
              className={cn("size-4.5 transition-transform duration-150", !collapsed && "rotate-180")}
            />
          </button>
        </h3>
        {collapsed ? null : (
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11 px-3! text-fg-muted!"
            disabled={!canMutate || !isOnline}
            title={!isOnline ? t("recipe.shopping.lists.offlineHint") : undefined}
            onClick={() => setClearOpen(true)}
          >
            {t("recipe.shopping.bought.clear")}
          </Button>
        )}
      </div>

      {collapsed ? null : (
        <ul className="flex flex-wrap gap-2">
          {entries.map((entry) => (
            <BoughtChip key={entry.id} entry={entry} onOpen={onOpenDetail} />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title={t("recipe.shopping.bought.clearConfirm.title")}
        description={t("recipe.shopping.bought.clearConfirm.description")}
        confirmLabel={t("recipe.shopping.bought.clearConfirm.confirm")}
        onConfirm={clear}
      />
    </section>
  );
}
