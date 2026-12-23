/** The item form's draft: text as typed, under the request's field names. */
import type { PantryItem, PantryPlace } from "@toon/shared";
import { translate } from "@/lib/i18n";
import type { FieldErrors } from "@/lib/validation";

export interface ItemDraft {
  name: string;
  quantity: string;
  unit: string;
  place: PantryPlace;
  bestBefore: string;
  storedOn: string;
  minQuantity: string;
  note: string;
}

/** `"1,5"` or `"1.5"` -> 1.5; `null` for anything that is no plain number. */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : null;
}

const quantityText = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

export function newItemDraft(place: PantryPlace, today: string): ItemDraft {
  return { name: "", quantity: "1", unit: "", place, bestBefore: "", storedOn: today, minQuantity: "", note: "" };
}

export function itemDraft(item: PantryItem): ItemDraft {
  return {
    name: item.name,
    quantity: quantityText(item.quantity),
    unit: item.unit ?? "",
    place: item.place,
    bestBefore: item.bestBefore ?? "",
    storedOn: item.storedOn ?? "",
    minQuantity: quantityText(item.minQuantity),
    note: item.note ?? "",
  };
}

export function itemBody(draft: ItemDraft) {
  return {
    ...draft,
    quantity: parseQuantity(draft.quantity) ?? 0,
    bestBefore: draft.bestBefore || null,
    storedOn: draft.storedOn || null,
    minQuantity: parseQuantity(draft.minQuantity),
  };
}

/** What `itemBody` had to guess at. An empty quantity is a mistake, an empty minimum is "no minimum". */
export function itemDraftErrors(draft: ItemDraft): FieldErrors {
  const errors: FieldErrors = {};
  const message = translate("common.form.invalidNumber");
  if (parseQuantity(draft.quantity) === null) errors.quantity = message;
  if (draft.minQuantity.trim() !== "" && parseQuantity(draft.minQuantity) === null) errors.minQuantity = message;
  return errors;
}
