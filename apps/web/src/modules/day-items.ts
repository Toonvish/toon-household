/**
 * The "Demnächst" list of Heute (ADR 0020): every enabled module answers with its entries for a range of days, the core
 * merges them. Pure, no registry import: manifests use it.
 */
import type { QueryKey, UseQueryOptions } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";

export interface DayRange {
  householdId: string;
  /** First and last day, `YYYY-MM-DD`, both included. */
  from: string;
  to: string;
}

export interface DayItem {
  id: string;
  /** `YYYY-MM-DD` */
  date: string;
  /** The place within the day: `HH:MM`, `""` for a whole-day entry (first), `"~"` for after everything timed. */
  order: string;
  title: string;
  detail?: string | undefined;
  icon: LucideIcon;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string>;
}

/** A query whose `data` is the module's day items; its cached data stays the module's own response. */
export type DayItemsQuery = UseQueryOptions<unknown, Error, DayItem[]>;

/**
 * The module's own query (same key, same persisted cache entry) read as day items. The cast is the one place where the
 * response type is forgotten: `UseQueryOptions` is invariant in it and the core never looks at it.
 */
export function dayItemsQuery<Data, Key extends QueryKey>(
  options: { queryKey: Key } & object,
  select: (data: Data) => DayItem[],
): DayItemsQuery {
  return { ...options, select } as unknown as DayItemsQuery;
}

/** By code unit: `localeCompare` would put "~" before the digits. */
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** All modules' items by day, then `order` (whole-day entries first), then title. */
export function mergeDayItems<T extends DayItem>(lists: readonly (readonly T[])[]): T[] {
  return lists
    .flat()
    .sort((a, b) => compare(a.date, b.date) || compare(a.order, b.order) || a.title.localeCompare(b.title));
}
