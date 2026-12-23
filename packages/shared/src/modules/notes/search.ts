import type { Note } from "./schemas.ts";

/** Pinned first, then the last change first. */
export function sortNotes<T extends Pick<Note, "pinned" | "updatedAt" | "id">>(notes: readonly T[]): T[] {
  return [...notes].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : a.id.localeCompare(b.id)),
  );
}

/** Whether every word of `query` occurs in the title, the text or an entry; an empty query matches everything. */
export function noteMatches(note: Pick<Note, "title" | "body" | "items">, query: string): boolean {
  const text = [note.title, note.body, ...note.items.map((item) => item.text)].join("\n").toLocaleLowerCase("de");
  return query
    .toLocaleLowerCase("de")
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** The entries of a pasted or typed block: one per line, bullets and boxes stripped, empty lines left out. */
export function parseNoteItems(text: string): string[] {
  return text
    .split("\n")
    .map((row) => row.replace(/^\s*(?:[-*•]\s+)?(?:\[[ xX]?\]\s*)?/, "").trim())
    .filter((row) => row.length > 0);
}
