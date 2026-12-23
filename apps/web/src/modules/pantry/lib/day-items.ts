import { pantryExpiring, type PantryItemListResponse } from "@toon/shared";
import { translate } from "@/lib/i18n";
import { dayItemsQuery, type DayItem, type DayItemsQuery, type DayRange } from "@/modules/day-items";
import { PLACE_ICONS, amountLabel, placeLabel } from "./display";
import { pantryItemsQuery } from "./queries";

/** What expires in the range, for Heute's "Demnächst"; expired things are the block's. */
export function pantryDayItems({ householdId, from, to }: DayRange): DayItemsQuery {
  return dayItemsQuery(pantryItemsQuery(householdId), (data: PantryItemListResponse) => dayItemsOf(data, from, to));
}

export function dayItemsOf({ items }: PantryItemListResponse, from: string, to: string): DayItem[] {
  return pantryExpiring(items, to).flatMap((item) =>
    item.bestBefore === null || item.bestBefore < from
      ? []
      : [
          {
            id: `pantry:${item.id}`,
            date: item.bestBefore,
            order: "",
            title: translate("pantry.home.dayItem", { name: item.name }),
            detail: `${placeLabel(item.place)}, ${amountLabel(item.quantity, item.unit)}`,
            icon: PLACE_ICONS[item.place],
            to: "/pantry/expiring",
          },
        ],
  );
}
