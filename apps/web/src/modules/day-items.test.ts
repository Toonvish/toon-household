import { describe, expect, test } from "bun:test";
import { Utensils } from "lucide-react";
import { mergeDayItems, type DayItem } from "./day-items";

const item = (id: string, date: string, order: string, title = id): DayItem => ({
  id,
  date,
  order,
  title,
  icon: Utensils,
  to: "/recipe",
});

describe("mergeDayItems", () => {
  test("orders by day, whole-day entries first, then by time, meals last, across modules", () => {
    const merged = mergeDayItems([
      [item("d", "2026-12-24", "~"), item("e", "2026-12-25", "")],
      [item("b", "2026-12-24", "08:00"), item("a", "2026-12-24", "", "Müll"), item("c", "2026-12-24", "18:30")],
    ]);
    expect(merged.map((entry) => entry.id)).toEqual(["a", "b", "c", "d", "e"]);
  });

  test("no module, no items", () => {
    expect(mergeDayItems([])).toEqual([]);
  });
});
