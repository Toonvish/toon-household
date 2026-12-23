import { expect, test } from "bun:test";
import { noteMatches, parseNoteItems, sortNotes } from "../src/index.ts";

test("sortNotes: pinned first, then the last change, without touching the input", () => {
  const notes = [
    { id: "a", pinned: false, updatedAt: "2026-12-01T00:00:00.000Z" },
    { id: "b", pinned: true, updatedAt: "2026-01-01T00:00:00.000Z" },
    { id: "c", pinned: false, updatedAt: "2026-12-02T00:00:00.000Z" },
    { id: "d", pinned: true, updatedAt: "2026-02-01T00:00:00.000Z" },
  ];
  expect(sortNotes(notes).map((note) => note.id)).toEqual(["d", "b", "c", "a"]);
  expect(notes[0]?.id).toBe("a");
});

test("noteMatches: every word somewhere, in any case; an empty search takes all", () => {
  const note = {
    title: "Für den Babysitter",
    body: "Fencheltee",
    items: [{ id: "1", text: "Nachtlicht", done: true }],
  };
  for (const query of ["", "  ", "BABY", "tee für", "nachtlicht fenchel"]) expect(noteMatches(note, query)).toBe(true);
  expect(noteMatches(note, "tee zucker")).toBe(false);
});

test("parseNoteItems: one per line, without bullets, boxes and empty lines", () => {
  expect(parseNoteItems("Milch\n - Brot \n* Butter\n• Käse\n[ ] Eier\n- [x] Mehl\n\n   \nT-Shirt")).toEqual([
    "Milch",
    "Brot",
    "Butter",
    "Käse",
    "Eier",
    "Mehl",
    "T-Shirt",
  ]);
  expect(parseNoteItems(" \n")).toEqual([]);
});
