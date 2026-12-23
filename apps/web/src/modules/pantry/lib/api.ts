/**
 * The pantry module's requests (docs/API.md "Pantry module") on the core helpers of `@/lib/api`. The exported functions are
 * `Promise` facades over `runPromise`.
 */
import {
  PantryItemChangeResponseSchema,
  PantryItemListResponseSchema,
  PantryItemSchema,
  type CreatePantryItemRequest,
  type PantryItem,
  type PantryItemChangeResponse,
  type UpdatePantryItemRequest,
} from "@toon/shared";
import { getJson, seg, sendJson, sendVoid } from "@/lib/api";
import { runPromise } from "@/lib/runtime";

function path(householdId: string, ...segments: string[]): string {
  return `/api/households/${seg(householdId)}/${["pantry", "items", ...segments].join("/")}`;
}

export const PantryApi = {
  fetchItems: (householdId: string) => getJson(PantryItemListResponseSchema, path(householdId)),
  createItem: (householdId: string, body: CreatePantryItemRequest) =>
    sendJson("POST", PantryItemSchema, path(householdId), body),
  updateItem: (householdId: string, itemId: string, body: UpdatePantryItemRequest) =>
    sendJson("PATCH", PantryItemSchema, path(householdId, seg(itemId)), body),
  deleteItem: (householdId: string, itemId: string) => sendVoid("DELETE", path(householdId, seg(itemId))),
  adjustItem: (householdId: string, itemId: string, delta: number) =>
    sendJson("POST", PantryItemChangeResponseSchema, path(householdId, seg(itemId), "adjust"), { delta }),
  finishItem: (householdId: string, itemId: string) =>
    sendJson("POST", PantryItemChangeResponseSchema, path(householdId, seg(itemId), "use-up")),
} as const;

export function createItem(householdId: string, body: CreatePantryItemRequest): Promise<PantryItem> {
  return runPromise(PantryApi.createItem(householdId, body));
}
export function updateItem(householdId: string, itemId: string, body: UpdatePantryItemRequest): Promise<PantryItem> {
  return runPromise(PantryApi.updateItem(householdId, itemId, body));
}
export function deleteItem(householdId: string, itemId: string): Promise<void> {
  return runPromise(PantryApi.deleteItem(householdId, itemId));
}
export function adjustItem(householdId: string, itemId: string, delta: number): Promise<PantryItemChangeResponse> {
  return runPromise(PantryApi.adjustItem(householdId, itemId, delta));
}
/** "Aufgebraucht". */
export function finishItem(householdId: string, itemId: string): Promise<PantryItemChangeResponse> {
  return runPromise(PantryApi.finishItem(householdId, itemId));
}
