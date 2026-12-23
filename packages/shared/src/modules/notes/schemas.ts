/**
 * The notes module's wire contract. `GET …/notes/entries` carries every note with its entries: the sections, the search,
 * Heute and the status line are filters over one cache entry.
 */
import { Schema, type Types } from "effect";
import { Bool, Enum, Str, keyed, maxItems, maxLength, minItems, minLength, trim } from "../../core/schemas/checks.ts";
import { IdSchema, IsoDateSchema } from "../../core/schemas/common.ts";
import { hasNoControlChars } from "../../core/schemas/user.ts";
import { NOTE_KINDS, NOTE_LIMITS } from "./limits.ts";

const line = (length: number) =>
  Str.pipe(trim).check(minLength(1), maxLength(length), keyed(hasNoControlChars, "server.validation.noControlChars"));
const Title = line(NOTE_LIMITS.titleMax);
const Body = Str.check(maxLength(NOTE_LIMITS.bodyMax));
const ItemText = line(NOTE_LIMITS.itemMax);

export const NoteKindSchema = Enum(NOTE_KINDS);
export type NoteKind = Types.DeepMutable<typeof NoteKindSchema.Type>;

export const NoteItemSchema = Schema.Struct({ id: IdSchema, text: Str, done: Bool });
export type NoteItem = Types.DeepMutable<typeof NoteItemSchema.Type>;

export const NoteSchema = Schema.Struct({
  id: IdSchema,
  kind: NoteKindSchema,
  title: Str,
  /** Empty for a list. */
  body: Str,
  /** In their order; empty for a text. */
  items: Schema.Array(NoteItemSchema),
  pinned: Bool,
  archived: Bool,
  createdAt: IsoDateSchema,
  /** The last change of title, text or entries. Ticking, pinning and archiving do not move it. */
  updatedAt: IsoDateSchema,
});
export type Note = Types.DeepMutable<typeof NoteSchema.Type>;

export const NoteListResponseSchema = Schema.Struct({ items: Schema.Array(NoteSchema) });
export type NoteListResponse = Types.DeepMutable<typeof NoteListResponseSchema.Type>;

export const CreateNoteRequestSchema = Schema.Struct({
  kind: NoteKindSchema,
  title: Title,
  body: Schema.optional(Body),
  items: Schema.optional(Schema.Array(ItemText).check(maxItems(NOTE_LIMITS.itemsMax))),
  pinned: Schema.optional(Bool),
});
export type CreateNoteRequest = Types.DeepMutable<typeof CreateNoteRequestSchema.Type>;

/**
 * PATCH. `items` is the whole list in its new order: an entry with its `id` keeps its tick, one without is new, one left out
 * is gone. `expectedUpdatedAt` is the version the editor loaded; a newer one is `409 notes_changed`.
 */
export const UpdateNoteRequestSchema = Schema.Struct({
  title: Schema.optional(Title),
  body: Schema.optional(Body),
  items: Schema.optional(
    Schema.Array(Schema.Struct({ id: Schema.optional(IdSchema), text: ItemText })).check(
      maxItems(NOTE_LIMITS.itemsMax),
    ),
  ),
  pinned: Schema.optional(Bool),
  archived: Schema.optional(Bool),
  expectedUpdatedAt: Schema.optional(IsoDateSchema),
});
export type UpdateNoteRequest = Types.DeepMutable<typeof UpdateNoteRequestSchema.Type>;

/** POST `…/entries/:noteId/items`: new entries at the end of the list. */
export const AddNoteItemsRequestSchema = Schema.Struct({
  items: Schema.Array(ItemText).check(minItems(1), maxItems(NOTE_LIMITS.itemsMax)),
});
export type AddNoteItemsRequest = Types.DeepMutable<typeof AddNoteItemsRequestSchema.Type>;

export const UpdateNoteItemRequestSchema = Schema.Struct({ done: Bool });
export type UpdateNoteItemRequest = Types.DeepMutable<typeof UpdateNoteItemRequestSchema.Type>;
