/** Notes and lists; served at /api/households/:householdId/notes/entries (docs/API.md "Notes module"). */
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { chain, householdModuleApi, RequireVerifiedEmail } from "../../../http/middleware.ts";

const params = { householdId: Schema.String };
const byId = { ...params, noteId: Schema.String };

export const NotesGroup = HttpApiGroup.make("notes.entries")
  .add(
    /** GET /api/households/:householdId/notes/entries */
    HttpApiEndpoint.get("list", "/", { params }),
    /** POST /api/households/:householdId/notes/entries */
    HttpApiEndpoint.post("create", "/", { params }),
    /** PATCH /api/households/:householdId/notes/entries/:noteId */
    HttpApiEndpoint.patch("update", "/:noteId", { params: byId }),
    /** DELETE /api/households/:householdId/notes/entries/:noteId */
    HttpApiEndpoint.delete("remove", "/:noteId", { params: byId }),
    /** POST /api/households/:householdId/notes/entries/:noteId/items */
    HttpApiEndpoint.post("addItems", "/:noteId/items", { params: byId }),
    /** PATCH /api/households/:householdId/notes/entries/:noteId/items/:itemId */
    HttpApiEndpoint.patch("setDone", "/:noteId/items/:itemId", { params: { ...byId, itemId: Schema.String } }),
    /** POST /api/households/:householdId/notes/entries/:noteId/uncheck */
    HttpApiEndpoint.post("uncheckAll", "/:noteId/uncheck", { params: byId }),
  )
  .prefix("/entries")
  .pipe(chain(RequireVerifiedEmail));

export const NotesApi = householdModuleApi("notes", HttpApi.make("notes.entries").add(NotesGroup));
