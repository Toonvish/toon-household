/** The pantry module's wire contract. `GET …/pantry/items` carries the whole stock; every section is a filter over it. */
import { Schema, type Types } from "effect";
import {
  Enum,
  Num,
  Str,
  keyed,
  keyedIssue,
  max,
  maxLength,
  min,
  minLength,
  partial,
  trim,
} from "../../core/schemas/checks.ts";
import { IdSchema, IsoDateSchema } from "../../core/schemas/common.ts";
import { hasNoControlChars } from "../../core/schemas/user.ts";
import { isAcceptedDate } from "../../core/dates.ts";
import { PANTRY_LIMITS, PANTRY_PLACES } from "./limits.ts";

const DateText = Str.check(keyed(isAcceptedDate, "server.pantry.invalidDate"));
const Day = Schema.optional(Schema.NullOr(DateText));
const Quantity = Num.check(min(0), max(PANTRY_LIMITS.quantityMax));

export const PantryPlaceSchema = Enum(PANTRY_PLACES);
export type PantryPlace = Types.DeepMutable<typeof PantryPlaceSchema.Type>;

export const PantryItemSchema = Schema.Struct({
  id: IdSchema,
  name: Str,
  /** 0 only for something that should always be there (`minQuantity`). */
  quantity: Num,
  unit: Schema.NullOr(Str),
  place: PantryPlaceSchema,
  bestBefore: Schema.NullOr(Str),
  /** Since when it is there: the day it was frozen or bought. */
  storedOn: Schema.NullOr(Str),
  /** "Immer da haben": less than this and it belongs on the shopping list. */
  minQuantity: Schema.NullOr(Num),
  note: Schema.NullOr(Str),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});
export type PantryItem = Types.DeepMutable<typeof PantryItemSchema.Type>;

export const PantryItemListResponseSchema = Schema.Struct({ items: Schema.Array(PantryItemSchema) });
export type PantryItemListResponse = Types.DeepMutable<typeof PantryItemListResponseSchema.Type>;

const PantryItemFields = Schema.Struct({
  name: Str.pipe(trim).check(
    minLength(1),
    maxLength(PANTRY_LIMITS.nameMax),
    keyed(hasNoControlChars, "server.validation.noControlChars"),
  ),
  quantity: Quantity,
  unit: Schema.optional(Schema.NullOr(Str.pipe(trim).check(maxLength(PANTRY_LIMITS.unitMax)))),
  place: PantryPlaceSchema,
  bestBefore: Day,
  storedOn: Day,
  minQuantity: Schema.optional(Schema.NullOr(Quantity)),
  note: Schema.optional(Schema.NullOr(Str.pipe(trim).check(maxLength(PANTRY_LIMITS.noteMax)))),
});

/** Nothing of it and no wish for it: that is not a stock entry. */
export const CreatePantryItemRequestSchema = PantryItemFields.check(
  Schema.makeFilter((value) =>
    value.quantity === 0 && !value.minQuantity ? keyedIssue("server.pantry.quantityRequired", ["quantity"]) : undefined,
  ),
);
export type CreatePantryItemRequest = Types.DeepMutable<typeof CreatePantryItemRequestSchema.Type>;

export const UpdatePantryItemRequestSchema = partial(PantryItemFields);
export type UpdatePantryItemRequest = Types.DeepMutable<typeof UpdatePantryItemRequestSchema.Type>;

/** POST `…/items/:itemId/adjust`: a step up or down, applied to what the database holds, never to what the phone saw. */
export const AdjustPantryItemRequestSchema = Schema.Struct({
  delta: Num.check(min(-PANTRY_LIMITS.quantityMax), max(PANTRY_LIMITS.quantityMax)),
});
export type AdjustPantryItemRequest = Types.DeepMutable<typeof AdjustPantryItemRequestSchema.Type>;

/** What a step or "Aufgebraucht" leaves: the item, or `null` when it is gone. */
export const PantryItemChangeResponseSchema = Schema.Struct({ item: Schema.NullOr(PantryItemSchema) });
export type PantryItemChangeResponse = Types.DeepMutable<typeof PantryItemChangeResponseSchema.Type>;
