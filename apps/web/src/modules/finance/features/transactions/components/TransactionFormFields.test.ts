import { describe, expect, test } from "bun:test";
import type { CategoryResponse } from "@toon/shared";
import { categoryIdToSave } from "./TransactionFormFields";

const picked = { id: "cat-2" } as CategoryResponse;

describe("categoryIdToSave", () => {
  test("an untouched picker keeps the stored category, even when the form could not show it", () => {
    expect(categoryIdToSave({ category: null }, "cat-1", false)).toBe("cat-1");
    expect(categoryIdToSave({ category: null }, null, false)).toBeNull();
  });

  test("a pick wins, and picking none clears it", () => {
    expect(categoryIdToSave({ category: picked }, "cat-1", true)).toBe("cat-2");
    expect(categoryIdToSave({ category: null }, "cat-1", true)).toBeNull();
  });
});
