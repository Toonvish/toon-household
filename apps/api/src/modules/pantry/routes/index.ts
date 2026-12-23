import type { AnyHttpApi } from "../../types.ts";
import { PantryItemsApi } from "./items.api.ts";
import { pantryItemsHandlers } from "./items.ts";

/** The pantry module's household APIs, read lazily by the manifest (the import cycle, CLAUDE.md). */
export function pantryHouseholdApis(): ReadonlyArray<AnyHttpApi> {
  return [PantryItemsApi];
}

/** The handlers of every group of `pantryHouseholdApis()`. */
export function pantryHouseholdHandlers() {
  return pantryItemsHandlers;
}
