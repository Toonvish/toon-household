import { Pantry } from "./services/pantry.service.ts";

/** Every service the pantry module provides (`src/modules/index.ts` `ModuleServices`). */
export type PantryServices = Pantry;

export function pantryLayer() {
  return Pantry.layer;
}
