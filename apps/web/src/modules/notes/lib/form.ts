/** The two forms' drafts. A new list is typed as lines; an existing one is edited entry by entry, so ticks survive. */
import { parseNoteItems, type Note, type NoteKind } from "@toon/shared";

export interface NewNoteDraft {
  kind: NoteKind;
  title: string;
  body: string;
  /** One entry per line. */
  items: string;
  pinned: boolean;
}

export function newNoteBody(draft: NewNoteDraft) {
  const { kind, title, pinned } = draft;
  return kind === "list"
    ? { kind, title, pinned, items: parseNoteItems(draft.items) }
    : { kind, title, pinned, body: draft.body };
}

export interface NoteItemDraft {
  /** A React key; an entry of its own has the stored `id`. */
  key: string;
  id?: string;
  text: string;
}

export interface EditNoteDraft {
  title: string;
  body: string;
  items: NoteItemDraft[];
}

export function editNoteDraft(note: Pick<Note, "title" | "body" | "items">): EditNoteDraft {
  return {
    title: note.title,
    body: note.body,
    items: note.items.map(({ id, text }) => ({ key: id, id, text })),
  };
}

/** An entry that was emptied is an entry that was removed. */
export function editNoteBody(kind: NoteKind, draft: EditNoteDraft) {
  if (kind === "text") return { title: draft.title, body: draft.body };
  return {
    title: draft.title,
    items: draft.items
      .filter((item) => item.text.trim() !== "")
      .map(({ id, text }) => (id === undefined ? { text } : { id, text })),
  };
}
