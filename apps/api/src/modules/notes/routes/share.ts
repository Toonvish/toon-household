import {
  AddNoteItemsRequestSchema,
  type Note,
  type SharedNote,
  UpdateNoteItemRequestSchema,
  UpdateSharedNoteRequestSchema,
} from "@toon/shared";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { type RateLimitRule, RateLimiter } from "../../../core/services/auth/rateLimit.ts";
import { ShareLinks } from "../../../core/services/share/shareLinks.ts";
import { CurrentMembership } from "../../../http/context.ts";
import { UNINTERRUPTIBLE } from "../../../http/middleware.ts";
import { clientIp, jsonBody } from "../../../http/request.ts";
import { json, noContent, sharedJson } from "../../../http/response.ts";
import { RateLimited } from "../../../lib/errors.ts";
import { Notes } from "../services/notes.service.ts";
import { NotesShareApi, NotesSharedApi } from "./share.api.ts";

/** Changes through one link from one address: far more than a hand makes, little enough to stop a script. */
export const SHARED_NOTE_WRITE_RULE: RateLimitRule = { limit: 1200, windowMs: 60 * 60_000 };

/** The note of the path as the household's own; `404 not_found` for another household's (D8). */
const ownNote = Effect.fnUntraced(function* (noteId: string) {
  const { householdId } = yield* CurrentMembership;
  yield* (yield* Notes).get(householdId, noteId);
  return { moduleId: "notes", householdId, entityId: noteId } as const;
});

export const notesShareHandlers = HttpApiBuilder.group(NotesShareApi, "notes.share", (handlers) =>
  handlers
    /** GET / — the link, or `null`. */
    .handle(
      "get",
      Effect.fn("notes.share.get")(function* ({ params }) {
        const links = yield* ShareLinks;
        return json({ share: yield* links.get(yield* ownNote(params.noteId)) });
      }),
      UNINTERRUPTIBLE,
    )
    /** POST / — the link that is there, or a new one. */
    .handle(
      "create",
      Effect.fn("notes.share.create")(function* ({ params }) {
        const links = yield* ShareLinks;
        return json({ share: yield* links.create(yield* ownNote(params.noteId)) });
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "end",
      Effect.fn("notes.share.end")(function* ({ params }) {
        const links = yield* ShareLinks;
        yield* links.end(yield* ownNote(params.noteId));
        return noContent();
      }),
      UNINTERRUPTIBLE,
    ),
);

function toSharedNote({ kind, title, body, items, updatedAt }: Note): SharedNote {
  return { kind, title, body, items, updatedAt };
}

/** The note behind a link, for a change: `429 rate_limited` comes after the link is known to be good. */
const writable = Effect.fnUntraced(function* (token: string) {
  const { householdId, entityId } = yield* (yield* ShareLinks).resolve("notes", token);
  const limit = yield* (yield* RateLimiter).check(`shared-note:${entityId}:${yield* clientIp}`, SHARED_NOTE_WRITE_RULE);
  if (!limit.allowed) return yield* new RateLimited({ retryAfterSeconds: limit.retryAfterSeconds });
  return { householdId, noteId: entityId };
});

export const notesSharedHandlers = HttpApiBuilder.group(NotesSharedApi, "notes.shared", (handlers) =>
  handlers
    .handle(
      "get",
      Effect.fn("notes.shared.get")(function* ({ params }) {
        const { householdId, entityId } = yield* (yield* ShareLinks).resolve("notes", params.token);
        return sharedJson(toSharedNote(yield* (yield* Notes).get(householdId, entityId)));
      }),
      UNINTERRUPTIBLE,
    )
    /** PATCH / — title, text and entries; `409 notes_changed` when `expectedUpdatedAt` is not the stored version. */
    .handle(
      "update",
      Effect.fn("notes.shared.update")(function* ({ params }) {
        const { householdId, noteId } = yield* writable(params.token);
        const change = yield* jsonBody(UpdateSharedNoteRequestSchema);
        return sharedJson(toSharedNote(yield* (yield* Notes).update(householdId, noteId, change)));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "addItems",
      Effect.fn("notes.shared.addItems")(function* ({ params }) {
        const { householdId, noteId } = yield* writable(params.token);
        const added = yield* jsonBody(AddNoteItemsRequestSchema);
        return sharedJson(toSharedNote(yield* (yield* Notes).addItems(householdId, noteId, added)));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "setDone",
      Effect.fn("notes.shared.setDone")(function* ({ params }) {
        const { householdId, noteId } = yield* writable(params.token);
        const { done } = yield* jsonBody(UpdateNoteItemRequestSchema);
        return sharedJson(toSharedNote(yield* (yield* Notes).setDone(householdId, noteId, params.itemId, done)));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "uncheckAll",
      Effect.fn("notes.shared.uncheckAll")(function* ({ params }) {
        const { householdId, noteId } = yield* writable(params.token);
        return sharedJson(toSharedNote(yield* (yield* Notes).uncheckAll(householdId, noteId)));
      }),
      UNINTERRUPTIBLE,
    ),
);
