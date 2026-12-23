import {
  AddNoteItemsRequestSchema,
  CreateNoteRequestSchema,
  UpdateNoteItemRequestSchema,
  UpdateNoteRequestSchema,
} from "@toon/shared";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { CurrentMembership } from "../../../http/context.ts";
import { UNINTERRUPTIBLE } from "../../../http/middleware.ts";
import { jsonBody } from "../../../http/request.ts";
import { created, json, noContent } from "../../../http/response.ts";
import { Notes } from "../services/notes.service.ts";
import { NotesApi } from "./notes.api.ts";

export const notesHandlers = HttpApiBuilder.group(NotesApi, "notes.entries", (handlers) =>
  handlers
    /** GET / — every note with its entries, archived ones too. */
    .handle(
      "list",
      Effect.fn("notes.entries.list")(function* () {
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        return json({ items: yield* notes.list(householdId) });
      }),
      UNINTERRUPTIBLE,
    )
    /** POST / — 201. */
    .handle(
      "create",
      Effect.fn("notes.entries.create")(function* () {
        const body = yield* jsonBody(CreateNoteRequestSchema);
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        const note = yield* notes.create(householdId, body);
        return created(note, `/api/households/${householdId}/notes/entries/${note.id}`);
      }),
      UNINTERRUPTIBLE,
    )
    /** PATCH /:noteId — `409 notes_changed` when `expectedUpdatedAt` is not the stored version. */
    .handle(
      "update",
      Effect.fn("notes.entries.update")(function* ({ params }) {
        const body = yield* jsonBody(UpdateNoteRequestSchema);
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        return json(yield* notes.update(householdId, params.noteId, body));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "remove",
      Effect.fn("notes.entries.remove")(function* ({ params }) {
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        yield* notes.remove(householdId, params.noteId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /:noteId/items — new entries at the end; answers the note. */
    .handle(
      "addItems",
      Effect.fn("notes.entries.addItems")(function* ({ params }) {
        const body = yield* jsonBody(AddNoteItemsRequestSchema);
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        return json(yield* notes.addItems(householdId, params.noteId, body));
      }),
      UNINTERRUPTIBLE,
    )
    /** PATCH /:noteId/items/:itemId — `{ done }`; answers the note. */
    .handle(
      "setDone",
      Effect.fn("notes.entries.setDone")(function* ({ params }) {
        const body = yield* jsonBody(UpdateNoteItemRequestSchema);
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        return json(yield* notes.setDone(householdId, params.noteId, params.itemId, body.done));
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /:noteId/uncheck — every entry open again; answers the note. */
    .handle(
      "uncheckAll",
      Effect.fn("notes.entries.uncheckAll")(function* ({ params }) {
        const notes = yield* Notes;
        const { householdId } = yield* CurrentMembership;
        return json(yield* notes.uncheckAll(householdId, params.noteId));
      }),
      UNINTERRUPTIBLE,
    ),
);
