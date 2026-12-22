/**
 * One line on a shopping list: a card with the name, where it comes from, the amount and the check circle.
 *
 * The WHOLE row checks the line off: it is tapped one-handed in a shop, so the circle is only the sign, never the target.
 * Checking off REMOVES the line (it reappears under "Heute gekauft"), so the feedback is a beat of the filled circle
 * before it goes. `ItemDetailDialog` (note, recipes, edit, remove) opens with a press-and-hold or a right click, and
 * through a real button: visible from `sm`, for screen readers only on a phone, where the page carries a hint instead.
 */
import { useState } from "react";
import { Check, Ellipsis } from "lucide-react";
import { formatQuantity, formatShoppingAmount, type ShoppingItem } from "@toon/shared";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { useLongPress } from "../lib/useLongPress";

/**
 * The muted second line. The note first, it was written for the shop. Then the recipes, from the resolved `sources`
 * and never from `sourceRecipeIds`, which keeps the ids of deleted recipes on purpose.
 */
function secondLine(item: ShoppingItem, t: ReturnType<typeof useT>): string {
  const [first, ...rest] = item.sources;
  const from = !first
    ? null
    : rest.length === 0
      ? first.title
      : t("recipe.shopping.item.sourcesMore", { name: first.title, count: rest.length });
  return [item.note, from].filter(Boolean).join(" · ");
}

export interface ShoppingItemRowProps {
  item: ShoppingItem;
  onCheck: (itemId: string) => void;
  onOpenDetails: (item: ShoppingItem) => void;
  /** False while the household is read-only for this user (see useCanMutate). */
  canMutate: boolean;
}

export function ShoppingItemRow({ item, onCheck, onOpenDetails, canMutate }: ShoppingItemRowProps) {
  const t = useT();
  const [ticking, setTicking] = useState(false);
  const amount = formatShoppingAmount(item, formatQuantity);
  const second = secondLine(item, t);

  const press = useLongPress(() => onOpenDetails(item));

  const check = () => {
    if (press.consume()) return;
    if (!canMutate || ticking) return;
    setTicking(true);
    onCheck(item.id);
  };

  return (
    <li
      className={cn(
        "relative flex min-w-0 items-stretch rounded-card transition-colors duration-150",
        ticking ? "bg-tone-soft text-tone-soft-fg" : "bg-surface text-fg",
      )}
    >
      <button
        type="button"
        onClick={check}
        disabled={!canMutate}
        aria-label={t("recipe.shopping.item.checkAriaLabel", { name: [item.name, amount].filter(Boolean).join(", ") })}
        {...press.handlers}
        className="group flex min-h-17 min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-card py-2.5 pr-3.5 pl-4.5 text-left select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn("text-item font-bold break-words", ticking && "line-through")}>{item.name}</span>
          {second ? <span className="truncate text-sm text-fg-muted">{second}</span> : null}
        </span>
        <span className="max-w-[45%] shrink-0 text-right text-control font-semibold tabular-nums">{amount}</span>
        <span
          className={cn(
            "flex size-9.5 shrink-0 items-center justify-center rounded-full transition-colors duration-150",
            ticking ? "bg-tone text-on-tone" : "border-2 border-brand-text/70 group-active:bg-tone-soft",
          )}
        >
          {ticking ? <Check aria-hidden="true" strokeWidth={3} className="size-5" /> : null}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onOpenDetails(item)}
        aria-label={t("recipe.shopping.item.details", { name: item.name })}
        className="sr-only sm:not-sr-only sm:flex sm:w-12 sm:shrink-0 sm:items-center sm:justify-center sm:rounded-card sm:text-fg-muted sm:focus-visible:outline-2 sm:focus-visible:-outline-offset-2 sm:focus-visible:outline-ring"
      >
        <Ellipsis aria-hidden="true" className="size-5" />
      </button>
    </li>
  );
}
