import { PANTRY_SOON_DAYS, addCalendarDays, type PantryItem, type PantryPlace } from "@toon/shared";
import { Package, Refrigerator, Snowflake, Warehouse, type LucideIcon } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { translate } from "@/lib/i18n";

export const PLACE_ICONS: Record<PantryPlace, LucideIcon> = {
  freezer: Snowflake,
  fridge: Refrigerator,
  pantry: Package,
  cellar: Warehouse,
};

/** "2 Stück", "1,5 kg", "3". */
export function amountLabel(quantity: number, unit: string | null): string {
  return [formatNumber(quantity), unit].filter(Boolean).join(" ");
}

export function placeLabel(place: PantryPlace): string {
  return translate(`pantry.place.${place}`);
}

/** Expired, within the next week, or neither: the colour of a date. */
export function urgency(item: Pick<PantryItem, "bestBefore">, today: string): "expired" | "soon" | null {
  if (item.bestBefore === null) return null;
  if (item.bestBefore < today) return "expired";
  return item.bestBefore <= addCalendarDays(today, PANTRY_SOON_DAYS) ? "soon" : null;
}

export function matchesName(item: Pick<PantryItem, "name">, search: string): boolean {
  return item.name.toLocaleLowerCase("de").includes(search.trim().toLocaleLowerCase("de"));
}
