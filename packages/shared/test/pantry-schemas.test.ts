/** The pantry module's wire contract (ADR 0022); `schema-golden-coverage.test.ts` wants a row here for every schema. */
import { describe, expect, test } from "bun:test";
import {
  AdjustPantryItemRequestSchema,
  CreatePantryItemRequestSchema,
  PANTRY_LIMITS,
  PantryItemChangeResponseSchema,
  PantryItemListResponseSchema,
  PantryItemSchema,
  PantryPlaceSchema,
  UpdatePantryItemRequestSchema,
  toValidationIssues,
} from "../src/index.ts";
import { testSchemaCases } from "./support/cases.ts";
import { safeParse } from "./support/schema.ts";

const ISO = "2026-12-23T10:00:00.000Z";
const item = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Erbsen",
  quantity: 1.5,
  unit: "Packungen",
  place: "freezer",
  bestBefore: null,
  storedOn: "2026-12-04",
  minQuantity: null,
  note: null,
  createdAt: ISO,
  updatedAt: ISO,
};
const create = { name: "Erbsen", quantity: 1, place: "freezer" };

const CASES = {
  PantryPlaceSchema: { schema: PantryPlaceSchema, ok: ["freezer", "cellar"], bad: ["garage", ""] },
  PantryItemSchema: { schema: PantryItemSchema, ok: [item], bad: [{ ...item, quantity: "1" }] },
  PantryItemListResponseSchema: { schema: PantryItemListResponseSchema, ok: [{ items: [item] }], bad: [{}] },
  PantryItemChangeResponseSchema: {
    schema: PantryItemChangeResponseSchema,
    ok: [{ item }, { item: null }],
    bad: [{}, item],
  },
  CreatePantryItemRequestSchema: {
    schema: CreatePantryItemRequestSchema,
    ok: [
      create,
      { ...create, quantity: 0.25, bestBefore: "2027-01-31", unit: "kg", note: "offen" },
      { ...create, quantity: 0, minQuantity: 2 },
      { ...create, quantity: PANTRY_LIMITS.quantityMax },
    ],
    bad: [
      { ...create, quantity: 0 },
      { ...create, quantity: 0, minQuantity: 0 },
      { ...create, quantity: -1 },
      { ...create, quantity: PANTRY_LIMITS.quantityMax + 1 },
      { ...create, name: " " },
      { ...create, bestBefore: "2027-02-29" },
      { ...create, unit: "x".repeat(PANTRY_LIMITS.unitMax + 1) },
      { name: "a", quantity: 1 },
    ],
  },
  UpdatePantryItemRequestSchema: {
    schema: UpdatePantryItemRequestSchema,
    ok: [{}, { quantity: 0 }, { bestBefore: null }],
    bad: [{ quantity: null }, { place: null }],
  },
  AdjustPantryItemRequestSchema: {
    schema: AdjustPantryItemRequestSchema,
    ok: [{ delta: -1 }, { delta: 0.5 }],
    bad: [{}, { delta: "1" }, { delta: -PANTRY_LIMITS.quantityMax - 1 }],
  },
};

describe("pantry schemas", () => {
  testSchemaCases(CASES);

  test("an entry with nothing of it and no wish is refused at the quantity", () => {
    const result = safeParse(CreatePantryItemRequestSchema, { ...create, quantity: 0 });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(toValidationIssues(result.error.issue).map((issue) => [issue.path, issue.i18n?.key])).toEqual([
      ["quantity", "server.pantry.quantityRequired"],
    ]);
  });
});
