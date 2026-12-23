/** The notes module's display, form and optimistic-tick logic. */
import { describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import type { Note, NoteListResponse } from "@toon/shared";
import { listSummary, todayList } from "./display";
import { editNoteBody, editNoteDraft, newNoteBody } from "./form";
import { applyItemDone, notesKeys } from "./queries";

const item = (id: string, done = false) => ({ id, text: id.toUpperCase(), done });
const note = (patch: Partial<Note> = {}): Note => ({
  id: "n1",
  kind: "list",
  title: "Packliste",
  body: "",
  items: [item("a"), item("b", true)],
  pinned: true,
  archived: false,
  shared: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...patch,
});

test("listSummary", () => {
  expect(listSummary(note())).toBe("1 von 2 offen");
  expect(listSummary(note({ items: [item("a", true)] }))).toBe("alles erledigt");
  expect(listSummary(note({ items: [] }))).toBe("noch leer");
});

test("todayList: the pinned list changed last that still has something open", () => {
  const later = "2026-12-09T00:00:00.000Z";
  const notes = [
    note(),
    note({ id: "n2", updatedAt: "2026-12-02T00:00:00.000Z" }),
    note({ id: "text", kind: "text", items: [], updatedAt: later }),
    note({ id: "loose", pinned: false, updatedAt: later }),
    note({ id: "archived", archived: true, updatedAt: later }),
    note({ id: "done", items: [item("a", true)], updatedAt: later }),
  ];
  expect(todayList(notes)?.id).toBe("n2");
  expect(todayList(notes.slice(2))).toBeNull();
});

describe("a tick", () => {
  test("changes one entry of one note in the cache, and an empty cache stays empty", () => {
    const client = new QueryClient();
    const change = { noteId: "n1", itemId: "a", done: true };
    applyItemDone(client, "h1", change);
    expect(client.getQueryData(notesKeys.entries("h1"))).toBeUndefined();

    const other = note({ id: "n2" });
    client.setQueryData<NoteListResponse>(notesKeys.entries("h1"), { items: [note(), other] });
    applyItemDone(client, "h1", change);
    const after = client.getQueryData<NoteListResponse>(notesKeys.entries("h1"));
    expect(after?.items[0]?.items).toEqual([item("a", true), item("b", true)]);
    expect(after?.items[1]).toBe(other);
  });
});

describe("the forms", () => {
  test("a new list is its lines, a new text its body", () => {
    const draft = { title: "x", body: "Text", items: "- a\n\nb", pinned: false };
    expect(newNoteBody({ ...draft, kind: "list" })).toEqual({
      kind: "list",
      title: "x",
      pinned: false,
      items: ["a", "b"],
    });
    expect(newNoteBody({ ...draft, kind: "text" })).toEqual({ kind: "text", title: "x", pinned: false, body: "Text" });
  });

  test("editing keeps the ids, drops what was emptied and never sends a tick", () => {
    const draft = editNoteDraft(note());
    draft.items[1]!.text = "  ";
    draft.items.unshift({ key: "new-1", text: "neu" });
    expect(editNoteBody("list", draft)).toEqual({
      title: "Packliste",
      items: [{ text: "neu" }, { id: "a", text: "A" }],
    });
    expect(editNoteBody("text", draft)).toEqual({ title: "Packliste", body: "" });
  });
});
