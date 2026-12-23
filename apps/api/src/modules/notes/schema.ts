/**
 * Drizzle (SQLite) schema of the notes module (`docs/modules/notes.md`, ADR 0022): `notes_notes` and the entries of its lists.
 * Conventions as in the calendar's schema: prefixed names, text ids, integer milliseconds from the Clock.
 */
import type { NoteKind } from "@toon/shared";
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { households } from "../../db/schema/core.ts";

export const notesNotes = sqliteTable(
  "notes_notes",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    kind: text("kind").$type<NoteKind>().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    pinned: integer("pinned", { mode: "boolean" }).notNull(),
    archived: integer("archived", { mode: "boolean" }).notNull(),
    createdAt: integer("created_at").notNull(),
    // The last change of title, body or entries, and the version `expectedUpdatedAt` is compared with.
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    index("notes_notes_household_idx").on(t.householdId),
    check("notes_notes_kind", sql`${t.kind} in ('text', 'list')`),
  ],
);
export type NotesNoteRow = typeof notesNotes.$inferSelect;

export const notesItems = sqliteTable(
  "notes_items",
  {
    id: text("id").primaryKey(),
    noteId: text("note_id")
      .notNull()
      .references(() => notesNotes.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    done: integer("done", { mode: "boolean" }).notNull(),
    position: integer("position").notNull(),
  },
  (t) => [index("notes_items_note_idx").on(t.noteId, t.position)],
);
export type NotesItemRow = typeof notesItems.$inferSelect;

export const notesTables = { notesNotes, notesItems };
