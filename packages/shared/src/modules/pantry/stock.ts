/** The pantry's rules, pure: what runs out of time and what runs out. `today` is always the caller's. */
import { type CalendarDateString, addCalendarDays } from "../../core/dates.ts";
import type { PantryItem } from "./schemas.ts";

/** Up to this many days ahead a thing counts as "läuft bald ab": Heute, the status line, the amber date. */
export const PANTRY_SOON_DAYS = 7;

/** Three decimals are enough for a kitchen, and 0.1 + 0.2 must not become 0.30000000000000004. */
export function roundPantryQuantity(quantity: number): number {
  return Math.round(quantity * 1000) / 1000;
}

/** The step of − and +: whole ones, and below one whatever is left. */
export function pantryQuantityAfter(quantity: number, delta: number): number {
  return Math.max(0, roundPantryQuantity(quantity + delta));
}

/** How much is missing up to `minQuantity`; 0 when enough is there or nobody asked for it. */
export function pantryMissing(item: Pick<PantryItem, "quantity" | "minQuantity">): number {
  return item.minQuantity === null ? 0 : Math.max(0, roundPantryQuantity(item.minQuantity - item.quantity));
}

/** What to buy, by name. */
export function pantryRestock<T extends Pick<PantryItem, "quantity" | "minQuantity" | "name">>(
  items: readonly T[],
): T[] {
  return items.filter((item) => pantryMissing(item) > 0).sort((a, b) => a.name.localeCompare(b.name));
}

type Dated = Pick<PantryItem, "bestBefore" | "quantity" | "name">;

/** Everything in stock with a date up to `until`, the most urgent first; expired things too. */
export function pantryExpiring<T extends Dated>(items: readonly T[], until: CalendarDateString): T[] {
  return items
    .filter((item) => item.quantity > 0 && item.bestBefore !== null && item.bestBefore <= until)
    .sort((a, b) =>
      a.bestBefore === b.bestBefore ? a.name.localeCompare(b.name) : a.bestBefore! < b.bestBefore! ? -1 : 1,
    );
}

/** What Heute shows: expired and the next `PANTRY_SOON_DAYS` days. */
export function pantrySoon<T extends Dated>(items: readonly T[], today: CalendarDateString): T[] {
  return pantryExpiring(items, addCalendarDays(today, PANTRY_SOON_DAYS));
}

/** The groups of "Läuft ab". */
export function pantryExpiryGroups<T extends Dated>(
  items: readonly T[],
  today: CalendarDateString,
): { expired: T[]; week: T[]; month: T[]; later: T[] } {
  const all = pantryExpiring(items, "9999-12-31");
  const week = addCalendarDays(today, PANTRY_SOON_DAYS);
  const month = addCalendarDays(today, 31);
  return {
    expired: all.filter((item) => item.bestBefore! < today),
    week: all.filter((item) => item.bestBefore! >= today && item.bestBefore! <= week),
    month: all.filter((item) => item.bestBefore! > week && item.bestBefore! <= month),
    later: all.filter((item) => item.bestBefore! > month),
  };
}
