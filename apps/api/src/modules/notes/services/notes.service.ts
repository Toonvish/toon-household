/**
 * `Notes`: the household's notes and lists. Every by-id lookup filters by the household (D8), an entry is addressed through
 * its note.
 *
 * Two people edit at once: a save of the editor carries `expectedUpdatedAt`, the version it loaded, and is
 * `409 notes_changed` when somebody saved in between. Ticking is not a save: it changes one entry, moves no version, and an
 * editor's save keeps the ticks of every entry it still lists.
 */
import {
  type AddNoteItemsRequest,
  type CreateNoteRequest,
  NOTE_LIMITS,
  type Note,
  type UpdateNoteRequest,
} from "@toon/shared";
import { and, asc, eq } from "drizzle-orm";
import { Clock, Context, Effect, Layer } from "effect";
import { ShareLinks } from "../../../core/services/share/shareLinks.ts";
import { Database } from "../../../db/database.ts";
import { ApiFailure, type DatabaseError, NotFound } from "../../../lib/errors.ts";
import { toIso } from "../../../lib/http.ts";
import { type NotesItemRow, type NotesNoteRow, notesItems, notesNotes } from "../schema.ts";

function toNoteDto(row: NotesNoteRow, items: readonly NotesItemRow[], shared: boolean): Note {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    items: items.filter((item) => item.noteId === row.id).map(({ id, text, done }) => ({ id, text, done })),
    pinned: row.pinned,
    archived: row.archived,
    shared,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

type NoteResult = Effect.Effect<Note, NotFound | ApiFailure | DatabaseError>;

export class Notes extends Context.Service<
  Notes,
  {
    /** Every note, archived ones too. */
    readonly list: (householdId: string) => Effect.Effect<Array<Note>, DatabaseError>;
    readonly get: (householdId: string, noteId: string) => Effect.Effect<Note, NotFound | DatabaseError>;
    readonly create: (householdId: string, input: CreateNoteRequest) => Effect.Effect<Note, DatabaseError>;
    readonly update: (householdId: string, noteId: string, input: UpdateNoteRequest) => NoteResult;
    readonly remove: (householdId: string, noteId: string) => Effect.Effect<void, NotFound | DatabaseError>;
    readonly addItems: (householdId: string, noteId: string, input: AddNoteItemsRequest) => NoteResult;
    readonly setDone: (householdId: string, noteId: string, itemId: string, done: boolean) => NoteResult;
    /** "Alle Haken entfernen": the list is ready for the next time. */
    readonly uncheckAll: (householdId: string, noteId: string) => NoteResult;
  }
>()("toon/api/modules/notes/services/notes.service/Notes") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const database = yield* Database;
      const shareLinks = yield* ShareLinks;

      const loadRow = Effect.fnUntraced(function* (householdId: string, noteId: string) {
        const row = (yield* database.use((db) =>
          db
            .select()
            .from(notesNotes)
            .where(and(eq(notesNotes.id, noteId), eq(notesNotes.householdId, householdId)))
            .limit(1),
        ))[0];
        if (row === undefined) return yield* new NotFound();
        return row;
      });

      const itemsOf = (noteId: string) =>
        database.use((db) =>
          db
            .select()
            .from(notesItems)
            .where(eq(notesItems.noteId, noteId))
            .orderBy(asc(notesItems.position), asc(notesItems.id)),
        );

      const load = Effect.fnUntraced(function* (householdId: string, noteId: string) {
        const row = yield* loadRow(householdId, noteId);
        const share = yield* shareLinks.get({ moduleId: "notes", householdId, entityId: noteId });
        return toNoteDto(row, yield* itemsOf(noteId), share !== null);
      });

      const loadList = Effect.fnUntraced(function* (householdId: string, noteId: string) {
        const row = yield* loadRow(householdId, noteId);
        if (row.kind !== "list") {
          return yield* new ApiFailure({ status: 409, code: "notes_not_a_list", text: "server.notes.notAList" });
        }
        return row;
      });

      /** Later than the row's own stamp, so that two saves in one millisecond are still two versions. */
      const nextVersion = Effect.fnUntraced(function* (previous: number) {
        return Math.max(yield* Clock.currentTimeMillis, previous + 1);
      });

      const list = Effect.fn("Notes.list")(function* (householdId: string) {
        const rows = yield* database.use((db) =>
          db.select().from(notesNotes).where(eq(notesNotes.householdId, householdId)).orderBy(asc(notesNotes.id)),
        );
        const items = yield* database.use((db) =>
          db
            .select({ item: notesItems })
            .from(notesItems)
            .innerJoin(notesNotes, eq(notesNotes.id, notesItems.noteId))
            .where(eq(notesNotes.householdId, householdId))
            .orderBy(asc(notesItems.position), asc(notesItems.id)),
        );
        const byNote = new Map<string, Array<NotesItemRow>>();
        for (const { item } of items) {
          const siblings = byNote.get(item.noteId);
          if (siblings === undefined) byNote.set(item.noteId, [item]);
          else siblings.push(item);
        }
        const shared = yield* shareLinks.sharedIds("notes", householdId);
        return rows.map((row) => toNoteDto(row, byNote.get(row.id) ?? [], shared.has(row.id)));
      });

      const create = Effect.fn("Notes.create")(function* (householdId: string, input: CreateNoteRequest) {
        const now = yield* Clock.currentTimeMillis;
        const isList = input.kind === "list";
        const row: NotesNoteRow = {
          id: crypto.randomUUID(),
          householdId,
          kind: input.kind,
          title: input.title,
          body: isList ? "" : (input.body ?? ""),
          pinned: input.pinned ?? false,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        const items = (isList ? (input.items ?? []) : []).map((text, position): NotesItemRow => ({
          id: crypto.randomUUID(),
          noteId: row.id,
          text,
          done: false,
          position,
        }));
        yield* database.transaction(
          Effect.gen(function* () {
            yield* database.use((db) => db.insert(notesNotes).values(row));
            if (items.length > 0) yield* database.use((db) => db.insert(notesItems).values(items));
          }),
        );
        return toNoteDto(row, items, false);
      });

      const update = Effect.fn("Notes.update")(function* (
        householdId: string,
        noteId: string,
        input: UpdateNoteRequest,
      ) {
        yield* database.transaction(
          Effect.gen(function* () {
            const row = yield* loadRow(householdId, noteId);
            if (input.expectedUpdatedAt !== undefined && Date.parse(input.expectedUpdatedAt) !== row.updatedAt) {
              return yield* new ApiFailure({ status: 409, code: "notes_changed", text: "server.notes.changed" });
            }
            const wanted = row.kind === "list" ? input.items : undefined;
            const body = row.kind === "text" ? input.body : undefined;
            const edited = input.title !== undefined || body !== undefined || wanted !== undefined;
            yield* database.use((db) =>
              db
                .update(notesNotes)
                .set({
                  title: input.title ?? row.title,
                  body: body ?? row.body,
                  pinned: input.pinned ?? row.pinned,
                  archived: input.archived ?? row.archived,
                  updatedAt: row.updatedAt,
                })
                .where(eq(notesNotes.id, noteId)),
            );
            if (!edited) return;
            const updatedAt = yield* nextVersion(row.updatedAt);
            yield* database.use((db) => db.update(notesNotes).set({ updatedAt }).where(eq(notesNotes.id, noteId)));
            if (wanted === undefined) return;

            // An id that is not (or no longer) an entry of THIS note is a new entry: it can never touch another note's.
            const known = new Map((yield* itemsOf(noteId)).map((item) => [item.id, item]));
            const next = wanted.map((entry, position): NotesItemRow => {
              const old = entry.id === undefined ? undefined : known.get(entry.id);
              if (old !== undefined) known.delete(old.id);
              return {
                id: old?.id ?? crypto.randomUUID(),
                noteId,
                text: entry.text,
                done: old?.done ?? false,
                position,
              };
            });
            yield* database.use((db) => db.delete(notesItems).where(eq(notesItems.noteId, noteId)));
            if (next.length > 0) yield* database.use((db) => db.insert(notesItems).values(next));
          }),
        );
        return yield* load(householdId, noteId);
      });

      const remove = Effect.fn("Notes.remove")(function* (householdId: string, noteId: string) {
        const removed = yield* database.use((db) =>
          db
            .delete(notesNotes)
            .where(and(eq(notesNotes.id, noteId), eq(notesNotes.householdId, householdId)))
            .returning({ id: notesNotes.id }),
        );
        if (removed.length === 0) return yield* new NotFound();
        yield* shareLinks.end({ moduleId: "notes", householdId, entityId: noteId });
      });

      const addItems = Effect.fn("Notes.addItems")(function* (
        householdId: string,
        noteId: string,
        input: AddNoteItemsRequest,
      ) {
        yield* database.transaction(
          Effect.gen(function* () {
            const row = yield* loadList(householdId, noteId);
            const items = yield* itemsOf(noteId);
            if (items.length + input.items.length > NOTE_LIMITS.itemsMax) {
              return yield* new ApiFailure({ status: 409, code: "notes_list_full", text: "server.notes.listFull" });
            }
            const first = (items.at(-1)?.position ?? -1) + 1;
            yield* database.use((db) =>
              db.insert(notesItems).values(
                input.items.map((text, index) => ({
                  id: crypto.randomUUID(),
                  noteId,
                  text,
                  done: false,
                  position: first + index,
                })),
              ),
            );
            const updatedAt = yield* nextVersion(row.updatedAt);
            yield* database.use((db) => db.update(notesNotes).set({ updatedAt }).where(eq(notesNotes.id, noteId)));
          }),
        );
        return yield* load(householdId, noteId);
      });

      const setDone = Effect.fn("Notes.setDone")(function* (
        householdId: string,
        noteId: string,
        itemId: string,
        done: boolean,
      ) {
        yield* loadList(householdId, noteId);
        const changed = yield* database.use((db) =>
          db
            .update(notesItems)
            .set({ done })
            .where(and(eq(notesItems.id, itemId), eq(notesItems.noteId, noteId)))
            .returning({ id: notesItems.id }),
        );
        if (changed.length === 0) return yield* new NotFound();
        return yield* load(householdId, noteId);
      });

      const uncheckAll = Effect.fn("Notes.uncheckAll")(function* (householdId: string, noteId: string) {
        yield* loadList(householdId, noteId);
        yield* database.use((db) => db.update(notesItems).set({ done: false }).where(eq(notesItems.noteId, noteId)));
        return yield* load(householdId, noteId);
      });

      return Notes.of({ list, get: load, create, update, remove, addItems, setDone, uncheckAll });
    }),
  );
}
