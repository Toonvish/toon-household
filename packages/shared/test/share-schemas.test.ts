/** The share links' wire contract (ADR 0023); `schema-golden-coverage.test.ts` wants a row here for every schema. */
import { describe, expect, test } from "bun:test";
import {
  SHARE_TOKEN_PATTERN,
  ShareLinkResponseSchema,
  ShareLinkSchema,
  SharedRecipeResponseSchema,
  SharedRecipeSchema,
} from "../src/index.ts";
import { testSchemaCases } from "./support/cases.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const link = { url: "https://haushalt.test/shared/notes/abc", createdAt: "2026-12-23T10:00:00.000Z" };
const recipe = {
  title: "Linsensuppe",
  description: null,
  imageUrl: null,
  sourceUrl: null,
  sourceName: "Oma",
  servingsAmount: 4,
  servingsUnit: "Portionen",
  prepMinutes: null,
  cookMinutes: 40,
  totalMinutes: null,
  difficulty: "einfach",
  course: "Hauptspeise",
  ingredients: [{ id: ID, position: 0, name: "Linsen", quantity: 200, unit: "g", raw: "200 g Linsen" }],
  steps: [{ id: ID, position: 0, text: "Kochen." }],
};

const CASES = {
  ShareLinkSchema: { schema: ShareLinkSchema, ok: [link], bad: [{ url: link.url }, { ...link, createdAt: "gestern" }] },
  ShareLinkResponseSchema: {
    schema: ShareLinkResponseSchema,
    ok: [{ share: link }, { share: null }],
    bad: [{}, link],
  },
  SharedRecipeSchema: {
    schema: SharedRecipeSchema,
    ok: [recipe, { ...recipe, course: null, difficulty: null, ingredients: [], steps: [] }],
    bad: [
      { ...recipe, servingsAmount: 0 },
      { ...recipe, course: undefined },
      { ...recipe, steps: [{ text: "ohne id" }] },
    ],
  },
  SharedRecipeResponseSchema: { schema: SharedRecipeResponseSchema, ok: [{ recipe }], bad: [recipe, {}] },
};

describe("share schemas", () => {
  testSchemaCases(CASES);

  test("a token is 43 characters of base64url, nothing around it", () => {
    const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde";
    expect(SHARE_TOKEN_PATTERN.test(token)).toBe(true);
    for (const other of ["", token.slice(1), `${token}a`, `${token}\n`, token.replace("A", "%"), `../${token}`]) {
      expect(SHARE_TOKEN_PATTERN.test(other), other).toBe(false);
    }
  });
});
