/** The pantry module's display, Heute, form and optimistic-step logic. */
import { describe, expect, test } from "bun:test";
import { CreatePantryItemRequestSchema, type PantryItem } from "@toon/shared";
import { validate } from "@/lib/validation";
import { dayItemsOf } from "./day-items";
import { amountLabel, matchesName, urgency } from "./display";
import { itemBody, itemDraft, itemDraftErrors, newItemDraft, parseQuantity } from "./form";
import { applyStep } from "./queries";

const TODAY = "2026-12-23";
const item = (patch: Partial<PantryItem> = {}): PantryItem => ({
  id: "i1",
  name: "Lasagne",
  quantity: 2,
  unit: null,
  place: "freezer",
  bestBefore: "2026-12-28",
  storedOn: "2026-10-02",
  minQuantity: null,
  note: null,
  createdAt: "2026-10-02T00:00:00.000Z",
  updatedAt: "2026-10-02T00:00:00.000Z",
  ...patch,
});

describe("applyStep follows the server's rule", () => {
  const other = item({ id: "i2" });

  test("a step changes one entry", () => {
    expect(applyStep([item(), other], "i1", 1)).toEqual([item({ quantity: 3 }), other]);
    expect(applyStep([item({ quantity: 1.5 })], "i1", -1)).toEqual([item({ quantity: 0.5 })]);
  });

  test("the last one leaves the list, or stays with 0 and without its dates", () => {
    expect(applyStep([item({ quantity: 1 }), other], "i1", -1)).toEqual([other]);
    expect(applyStep([item({ quantity: 0.5, minQuantity: 2 })], "i1", -1)).toEqual([
      item({ quantity: 0, minQuantity: 2, bestBefore: null, storedOn: null }),
    ]);
  });
});

test("urgency: expired, a week, neither", () => {
  const of = (bestBefore: string | null) => urgency({ bestBefore }, TODAY);
  expect(["2026-12-22", TODAY, "2026-12-30", "2026-12-31", null].map(of)).toEqual([
    "expired",
    "soon",
    "soon",
    null,
    null,
  ]);
});

test("amountLabel and matchesName", () => {
  expect(amountLabel(1.5, "kg")).toBe("1,5 kg");
  expect(amountLabel(3, null)).toBe("3");
  expect(matchesName({ name: "Rote Grütze" }, " GRÜ ")).toBe(true);
  expect(matchesName({ name: "Rote Grütze" }, "rote x")).toBe(false);
});

test("dayItemsOf: the days asked for, expired things are the block's", () => {
  const items = [
    item({ id: "old", bestBefore: "2026-12-20" }),
    item(),
    item({ id: "later", bestBefore: "2027-03-01" }),
  ];
  expect(dayItemsOf({ items }, TODAY, "2026-12-30")).toMatchObject([
    { id: "pantry:i1", date: "2026-12-28", detail: "Gefrierschrank, 2", to: "/pantry/expiring" },
  ]);
});

describe("the form", () => {
  test("parseQuantity takes a comma or a point and nothing else", () => {
    expect(["1", " 1,5 ", "0.25", "", "1,5,5", "-1", "1e3", "zwei"].map(parseQuantity)).toEqual([
      1,
      1.5,
      0.25,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  test("a stored item survives an unchanged form", () => {
    const stored = item({ quantity: 1.5, minQuantity: 2, unit: "kg", note: "offen" });
    const { id: _id, createdAt: _c, updatedAt: _u, ...fields } = stored;
    expect(itemBody(itemDraft(stored))).toEqual(fields as never);
  });

  test("a new item starts with one, stored today; a quantity that is no number is named", () => {
    const draft = newItemDraft("cellar", TODAY);
    expect(Object.keys(validate(CreatePantryItemRequestSchema, itemBody(draft)).errors ?? {})).toEqual(["name"]);
    expect(itemBody(draft)).toMatchObject({ quantity: 1, place: "cellar", storedOn: TODAY, bestBefore: null });
    expect(itemDraftErrors(draft)).toEqual({});
    expect(Object.keys(itemDraftErrors({ ...draft, quantity: "", minQuantity: "x" }))).toEqual([
      "quantity",
      "minQuantity",
    ]);
  });
});
