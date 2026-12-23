import { expect, test } from "bun:test";
import { hasLongWord } from "./long-word";

test("counts the longest word, not the text, and a hyphen is a place to break", () => {
  expect(hasLongWord("Waschmaschine", 13)).toBe(true);
  expect(hasLongWord("Waschmaschine", 14)).toBe(false);
  expect(hasLongWord("Klassische Pfannkuchen vom Blech", 12)).toBe(false);
  expect(hasLongWord("Muster-Versicherung", 13)).toBe(false);
  expect(hasLongWord("", 1)).toBe(false);
});
