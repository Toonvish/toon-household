import { describe, expect, test } from "bun:test";
import { activeShoppingList, dinnerOf, sumItemCounts } from "./today";

const meal = (id: string, plannedOn: string, position: number, cookedAt: string | null = null) => ({
  id,
  plannedOn,
  position,
  cookedAt,
});

describe("dinnerOf", () => {
  test("nothing planned today", () => {
    expect(dinnerOf([], "2026-12-22")).toBeNull();
    expect(dinnerOf([meal("a", "2026-12-23", 0)], "2026-12-22")).toBeNull();
  });

  test("the first meal of today that is not cooked, and how many more there are", () => {
    const entries = [meal("b", "2026-12-22", 1), meal("a", "2026-12-22", 0, "2026-12-22T12:00:00.000Z")];
    expect(dinnerOf(entries, "2026-12-22")).toMatchObject({ entry: { id: "b" }, more: 1 });
  });

  test("everything cooked: the last meal stays", () => {
    const cooked = "2026-12-22T12:00:00.000Z";
    const entries = [meal("a", "2026-12-22", 0, cooked), meal("b", "2026-12-22", 1, cooked)];
    expect(dinnerOf(entries, "2026-12-22")).toMatchObject({ entry: { id: "b" }, more: 1 });
  });
});

describe("sumItemCounts", () => {
  test("no lists: a known 0", () => {
    expect(sumItemCounts([])).toBe(0);
  });

  test("every list carries itemCount: their sum", () => {
    expect(sumItemCounts([{ itemCount: 3 }, { itemCount: 0 }, { itemCount: 4 }])).toBe(7);
  });

  test("one list lacks itemCount: undefined (rendered as nothing)", () => {
    expect(sumItemCounts([{ itemCount: 3 }, {}, { itemCount: 4 }])).toBeUndefined();
    expect(sumItemCounts([{ itemCount: 3 }, { itemCount: undefined }])).toBeUndefined();
  });
});

describe("activeShoppingList", () => {
  test("the first list", () => {
    expect(activeShoppingList([{ id: "a" }, { id: "b" }])?.id).toBe("a");
  });
  test("the household's primary list wins", () => {
    expect(activeShoppingList([{ id: "a" }, { id: "b", isPrimary: true }])?.id).toBe("b");
  });
  test("no lists", () => {
    expect(activeShoppingList([])).toBeNull();
  });
});
