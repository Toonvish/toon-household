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
  /** Whether a share link opens it to people without an account (ADR 0023). */
  shared: Bool,
  createdAt: IsoDateSchema,
  /** The last change of title, text or entries. Ticking, pinning and archiving do not move it. */
  updatedAt: IsoDateSchema,
});
export type Note = Types.DeepMutable<typeof NoteSchema.Type>;

/** What a share link shows of a note (ADR 0023): its content, nothing about the household. */
export const SharedNoteSchema = Schema.Struct({
  kind: NoteKindSchema,
  title: Str,
  body: Str,
  items: Schema.Array(NoteItemSchema),
  updatedAt: IsoDateSchema,
});
export type SharedNote = Types.DeepMutable<typeof SharedNoteSchema.Type>;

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

const ContentChange = {
  title: Schema.optional(Title),
  body: Schema.optional(Body),
  items: Schema.optional(
    Schema.Array(Schema.Struct({ id: Schema.optional(IdSchema), text: ItemText })).check(
      maxItems(NOTE_LIMITS.itemsMax),
    ),
  ),
  expectedUpdatedAt: Schema.optional(IsoDateSchema),
};

/** PATCH through a share link: the content only. Pinning, archiving and deleting stay with the household. */
export const UpdateSharedNoteRequestSchema = Schema.Struct(ContentChange);
export type UpdateSharedNoteRequest = Types.DeepMutable<typeof UpdateSharedNoteRequestSchema.Type>;

/**
 * PATCH. `items` is the whole list in its new order: an entry with its `id` keeps its tick, one without is new, one left out
 * is gone. `expectedUpdatedAt` is the version the editor loaded; a newer one is `409 notes_changed`.
 */
export const UpdateNoteRequestSchema = Schema.Struct({
  ...ContentChange,
  pinned: Schema.optional(Bool),
  archived: Schema.optional(Bool),
});
export type UpdateNoteRequest = Types.DeepMutable<typeof UpdateNoteRequestSchema.Type>;

/** POST `…/entries/:noteId/items`: new entries at the end of the list. */
export const AddNoteItemsRequestSchema = Schema.Struct({
  items: Schema.Array(ItemText).check(minItems(1), maxItems(NOTE_LIMITS.itemsMax)),
});
export type AddNoteItemsRequest = Types.DeepMutable<typeof AddNoteItemsRequestSchema.Type>;

export const UpdateNoteItemRequestSchema = Schema.Struct({ done: Bool });
export type UpdateNoteItemRequest = Types.DeepMutable<typeof UpdateNoteItemRequestSchema.Type>;
