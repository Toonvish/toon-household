import { describe, expect, test } from "bun:test";
import { pantryExpiryGroups, pantryMissing, pantryQuantityAfter, pantryRestock, pantrySoon } from "../src/index.ts";

const TODAY = "2026-12-23";
const item = (name: string, bestBefore: string | null, quantity = 1, minQuantity: number | null = null) => ({
  name,
  bestBefore,
  quantity,
  minQuantity,
});

test("pantryQuantityAfter never goes below 0 and has no float dust", () => {
  expect(pantryQuantityAfter(0.1, 0.2)).toBe(0.3);
  expect(pantryQuantityAfter(0.5, -1)).toBe(0);
  expect(pantryQuantityAfter(3, -1)).toBe(2);
});

test("pantryMissing and pantryRestock: less than wanted, by name", () => {
  expect(pantryMissing(item("a", null, 1.5, 4))).toBe(2.5);
  expect(pantryMissing(item("a", null, 5, 4))).toBe(0);
  expect(pantryMissing(item("a", null, 0, null))).toBe(0);
  const items = [item("Reis", null, 0, 1), item("Mehl", null, 1, 1), item("Bohnen", null, 1, 3)];
  expect(pantryRestock(items).map(({ name }) => name)).toEqual(["Bohnen", "Reis"]);
});

describe("dates", () => {
  const items = [
    item("später", "2027-06-01"),
    item("heute", "2026-12-23"),
    item("gestern", "2026-12-22"),
    item("in 7 Tagen", "2026-12-30"),
    item("in 8 Tagen", "2026-12-31"),
    item("in 31 Tagen", "2027-01-23"),
    item("ohne", null),
    item("leer", "2026-12-20", 0, 2),
  ];
  const names = (list: ReadonlyArray<{ name: string }>) => list.map(({ name }) => name);

  test("pantrySoon: expired and up to a week, the most urgent first; nothing that is not there", () => {
    expect(names(pantrySoon(items, TODAY))).toEqual(["gestern", "heute", "in 7 Tagen"]);
  });

  test("pantryExpiryGroups puts every dated thing in exactly one group", () => {
    const { expired, week, month, later } = pantryExpiryGroups(items, TODAY);
    expect([expired, week, month, later].map(names)).toEqual([
      ["gestern"],
      ["heute", "in 7 Tagen"],
      ["in 8 Tagen", "in 31 Tagen"],
      ["später"],
    ]);
  });
});
