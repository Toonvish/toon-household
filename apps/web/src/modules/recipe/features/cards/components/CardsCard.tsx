/**
 * The "Treuekarten" panel on `/recipe/shopping` — the ONLY way into the wallet on a phone.
 *
 * `/recipe/shopping/cards` is not a tab (the tab bar is full and deliberately so, see
 * `components/layout/nav-items.ts`) and there is no sidebar below `lg`, so deleting
 * this panel would make the whole feature unreachable on the device it exists for.
 * Same rule as `GroupsCard` on `/settings`.
 *
 * It shows the saved cards as chips that open the till screen DIRECTLY, because
 * that is the actual journey: you are standing at the checkout with the shopping
 * list open and you need the Payback code now, not after two more taps. Managing
 * them is the secondary action.
 *
 * `compact` is `1g`'s condensed phone tile in the overview's 2-up grid (a heading
 * plus the single most relevant card); the default is `1c`'s wider desktop panel
 * (the chip row, the "Manage" link and a dashed "+ Karte hinzufügen" tile). Both are
 * ONE component with ONE data source (`useCards`) — the compact tile still routes
 * to `/recipe/shopping/cards`, so it never becomes a second, forked way into the wallet.
 *
 * The dashed add tile is gated with `useCanMutate()` — the OPPOSITE rule from this
 * screen's list/plan actions (`ShoppingListsPage`'s own `canManage`): a card write
 * is an ordinary online mutation with no offline outbox, so `canMutate: false`
 * offline is exactly right here, unlike on the shopping screens themselves.
 * Showing a barcode is a read and is never gated at all.
 */
import { useState } from "react";
import { CreditCard, Plus } from "lucide-react";
import type { Card as CardEntity } from "@toon/shared";
import { Button, Card } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import { AppLink } from "@/lib/nav";
import { CardDisplayDialog } from "./CardDisplayDialog";
import { CardFormDialog } from "./CardFormDialog";
import { useCards } from "../lib/queries";

/** How many chips fit before the row starts to look like a list. */
const MAX_CHIPS = 4;

export function CardsCard() {
  const t = useT();
  const cards = useCards();
  const [showing, setShowing] = useState<CardEntity | null>(null);
  const [adding, setAdding] = useState(false);
  const { canMutate, reason } = useCanMutate();

  // While the wallet is loading — or has failed, which offline is the normal case —
  // the panel still renders its link. An empty panel that says what it is for beats
  // one that vanishes, because vanishing hides the whole feature.
  const items = cards.data ?? [];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="flex items-center gap-2 font-display text-display-md font-bold">
          <CreditCard aria-hidden="true" className="size-5 text-brand-text" />
          {t("recipe.cards.link.panelTitle")}
        </h2>
        <AppLink
          to="/recipe/shopping/cards"
          className="-my-2.5 flex min-h-11 items-center text-sm font-semibold text-brand-text"
        >
          {t("recipe.cards.link.action")}
        </AppLink>
        <p className="w-full text-sm text-fg-muted">{t("recipe.cards.link.description")}</p>
      </div>

      {items.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {items.slice(0, MAX_CHIPS).map((card) => (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => setShowing(card)}
                className="min-h-11 max-w-full truncate rounded-full bg-well px-4 text-control font-semibold text-fg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {card.label}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">{t("recipe.cards.empty.title")}</p>
      )}

      <Button
        variant="dashed"
        leftIcon={<Plus className="size-4" />}
        disabled={!canMutate}
        title={reason}
        onClick={() => setAdding(true)}
        fullWidth
      >
        {t("recipe.cards.add")}
      </Button>

      <CardDisplayDialog card={showing} onClose={() => setShowing(null)} />
      <CardFormDialog open={adding} onClose={() => setAdding(false)} card={null} />
    </Card>
  );
}
