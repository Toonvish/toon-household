import { describe, expect, test } from "bun:test";
import { toggleTagFilter } from "./tag-filter";

const main = { id: "main", kind: "course" as const };
const dessert = { id: "dessert", kind: "course" as const };
const vegan = { id: "vegan", kind: "free" as const };
const quick = { id: "quick", kind: "free" as const };
const tags = [main, dessert, vegan, quick];

describe("toggleTagFilter", () => {
  test("a second course replaces the first, the free tags stay", () => {
    expect(toggleTagFilter(["vegan", "main"], dessert, tags)).toEqual(["vegan", "dessert"]);
  });
  test("free tags add up", () => {
    expect(toggleTagFilter(["main", "vegan"], quick, tags)).toEqual(["main", "vegan", "quick"]);
  });
  test("a selected tag of either kind is taken out", () => {
    expect(toggleTagFilter(["main", "vegan"], main, tags)).toEqual(["vegan"]);
    expect(toggleTagFilter(["main", "vegan"], vegan, tags)).toEqual(["main"]);
  });
});
