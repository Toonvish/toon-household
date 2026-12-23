/**
 * A note's share link (ADR 0023; docs/API.md "Notes module"): the household manages it at
 * /api/households/:householdId/notes/entries/:noteId/share, whoever has it reads and edits the note at
 * /api/notes/shared/:token, without a session.
 */
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { chain, householdModuleApi, publicModuleApi, RequireVerifiedEmail } from "../../../http/middleware.ts";

const params = { householdId: Schema.String, noteId: Schema.String };

export const NotesShareGroup = HttpApiGroup.make("notes.share")
  .add(
    /** GET /api/households/:householdId/notes/entries/:noteId/share */
    HttpApiEndpoint.get("get", "/", { params }),
    /** POST /api/households/:householdId/notes/entries/:noteId/share */
    HttpApiEndpoint.post("create", "/", { params }),
    /** DELETE /api/households/:householdId/notes/entries/:noteId/share */
    HttpApiEndpoint.delete("end", "/", { params }),
  )
  .prefix("/entries/:noteId/share")
  .pipe(chain(RequireVerifiedEmail));

export const NotesShareApi = householdModuleApi("notes", HttpApi.make("notes.share").add(NotesShareGroup));

const byToken = { token: Schema.String };

export const NotesSharedGroup = HttpApiGroup.make("notes.shared")
  .add(
    /** GET /api/notes/shared/:token */
    HttpApiEndpoint.get("get", "/", { params: byToken }),
    /** PATCH /api/notes/shared/:token */
    HttpApiEndpoint.patch("update", "/", { params: byToken }),
    /** POST /api/notes/shared/:token/items */
    HttpApiEndpoint.post("addItems", "/items", { params: byToken }),
    /** PATCH /api/notes/shared/:token/items/:itemId */
    HttpApiEndpoint.patch("setDone", "/items/:itemId", { params: { ...byToken, itemId: Schema.String } }),
    /** POST /api/notes/shared/:token/uncheck */
    HttpApiEndpoint.post("uncheckAll", "/uncheck", { params: byToken }),
  )
  .prefix("/shared/:token");

export const NotesSharedApi = publicModuleApi("notes", HttpApi.make("notes.shared").add(NotesSharedGroup));
