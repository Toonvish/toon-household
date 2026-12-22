import { describe, expect, test } from "bun:test";
import { kindPayer, kindPurpose, kindWithPayer, kindWithPurpose, TX_KINDS } from "./kinds";

describe("the four kinds as two questions", () => {
  test("payer and purpose name each kind exactly once", () => {
    expect(TX_KINDS.map((kind) => [kind, kindPayer(kind), kindPurpose(kind)])).toEqual([
      ["MINE_SPLIT", "me", "split"],
      ["THEIRS_SPLIT", "other", "split"],
      ["FOR_THEM", "me", "onlyOther"],
      ["TRANSFER", "other", "settlement"],
    ]);
  });

  test("every answer the user taps is the one the resulting kind shows", () => {
    for (const kind of TX_KINDS) {
      for (const payer of ["me", "other"] as const) expect(kindPayer(kindWithPayer(kind, payer))).toBe(payer);
      for (const purpose of ["split", "onlyOther", "settlement"] as const) {
        expect(kindPurpose(kindWithPurpose(kind, purpose))).toBe(purpose);
      }
    }
  });

  test("an answer that is already given changes nothing", () => {
    for (const kind of TX_KINDS) {
      expect(kindWithPayer(kind, kindPayer(kind))).toBe(kind);
      expect(kindWithPurpose(kind, kindPurpose(kind))).toBe(kind);
    }
  });

  test("a pair without a kind falls back to a shared booking of the chosen payer", () => {
    expect(kindWithPayer("FOR_THEM", "other")).toBe("THEIRS_SPLIT");
    expect(kindWithPayer("TRANSFER", "me")).toBe("MINE_SPLIT");
    expect(kindWithPurpose("FOR_THEM", "split")).toBe("MINE_SPLIT");
    expect(kindWithPurpose("TRANSFER", "split")).toBe("THEIRS_SPLIT");
  });
});
